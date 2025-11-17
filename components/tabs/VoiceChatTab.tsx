import React, { useState, useRef, useEffect, useCallback } from 'react';
// FIX: Remove unexported 'LiveSession' type.
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { MicIcon, StopIcon } from '../icons';

// Audio encoding/decoding functions as per documentation
function encode(bytes: Uint8Array): string {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

function decode(base64: string): Uint8Array {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
}

async function decodeAudioData(
    data: Uint8Array,
    ctx: AudioContext,
    sampleRate: number,
    numChannels: number,
): Promise<AudioBuffer> {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

    for (let channel = 0; channel < numChannels; channel++) {
        const channelData = buffer.getChannelData(channel);
        for (let i = 0; i < frameCount; i++) {
            channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
        }
    }
    return buffer;
}


const VoiceChatTab: React.FC = () => {
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [transcripts, setTranscripts] = useState<{ speaker: 'user' | 'model'; text: string }[]>([]);
  const [status, setStatus] = useState('Idle. Click Start to begin conversation.');
  
  // FIX: Use Promise<any> because LiveSession is not an exported type.
  const sessionRef = useRef<Promise<any> | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const playingSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);

  const currentInputTranscriptionRef = useRef('');
  const currentOutputTranscriptionRef = useRef('');

  const stopSession = useCallback(() => {
    console.log('Stopping session...');
    setIsSessionActive(false);
    setStatus('Session ended. Click Start to begin again.');

    if (sessionRef.current) {
        sessionRef.current.then(session => session.close());
        sessionRef.current = null;
    }

    if(mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
        mediaStreamRef.current = null;
    }

    if(scriptProcessorRef.current) {
        scriptProcessorRef.current.disconnect();
        scriptProcessorRef.current = null;
    }
    
    if(mediaStreamSourceRef.current) {
        mediaStreamSourceRef.current.disconnect();
        mediaStreamSourceRef.current = null;
    }
    
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close();
        audioContextRef.current = null;
    }

    if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
        playingSourcesRef.current.forEach(source => source.stop());
        playingSourcesRef.current.clear();
        outputAudioContextRef.current.close();
        outputAudioContextRef.current = null;
    }
  }, []);
  
  const startSession = async () => {
    if (isSessionActive) return;
    
    setTranscripts([]);
    currentInputTranscriptionRef.current = '';
    currentOutputTranscriptionRef.current = '';
    nextStartTimeRef.current = 0;

    setStatus('Requesting microphone access...');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      setStatus('Connecting to Gemini...');

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });

      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      sessionRef.current = ai.live.connect({
        // FIX: Corrected model name to full year.
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
            },
        },
        callbacks: {
            onopen: () => {
                setStatus('Connected. Start speaking.');
                setIsSessionActive(true);

                audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
                const source = audioContextRef.current.createMediaStreamSource(stream);
                mediaStreamSourceRef.current = source;
                
                const scriptProcessor = audioContextRef.current.createScriptProcessor(4096, 1, 1);
                scriptProcessorRef.current = scriptProcessor;

                scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                    const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                    const l = inputData.length;
                    const int16 = new Int16Array(l);
                    for (let i = 0; i < l; i++) {
                        int16[i] = inputData[i] * 32768;
                    }
                    const pcmBlob = {
                        data: encode(new Uint8Array(int16.buffer)),
                        mimeType: 'audio/pcm;rate=16000',
                    };

                    if (sessionRef.current) {
                        sessionRef.current.then((session) => {
                            session.sendRealtimeInput({ media: pcmBlob });
                        });
                    }
                };
                source.connect(scriptProcessor);
                scriptProcessor.connect(audioContextRef.current.destination);
            },
            onmessage: async (message: LiveServerMessage) => {
                // Handle transcription
                if (message.serverContent?.inputTranscription) {
                    currentInputTranscriptionRef.current += message.serverContent.inputTranscription.text;
                    setTranscripts(prev => {
                        const last = prev[prev.length - 1];
                        if (last?.speaker === 'user') {
                            return [...prev.slice(0, -1), { speaker: 'user', text: currentInputTranscriptionRef.current }];
                        }
                        return [...prev, { speaker: 'user', text: currentInputTranscriptionRef.current }];
                    });
                }
                if (message.serverContent?.outputTranscription) {
                    currentOutputTranscriptionRef.current += message.serverContent.outputTranscription.text;
                     setTranscripts(prev => {
                        const last = prev[prev.length - 1];
                        if (last?.speaker === 'model') {
                            return [...prev.slice(0, -1), { speaker: 'model', text: currentOutputTranscriptionRef.current }];
                        }
                        return [...prev, { speaker: 'model', text: currentOutputTranscriptionRef.current }];
                    });
                }
                if (message.serverContent?.turnComplete) {
                    currentInputTranscriptionRef.current = '';
                    currentOutputTranscriptionRef.current = '';
                }

                // Handle audio playback
                const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData.data;
                if (base64Audio && outputAudioContextRef.current) {
                    const audioCtx = outputAudioContextRef.current;
                    nextStartTimeRef.current = Math.max(nextStartTimeRef.current, audioCtx.currentTime);
                    const audioBuffer = await decodeAudioData(decode(base64Audio), audioCtx, 24000, 1);
                    
                    const source = audioCtx.createBufferSource();
                    source.buffer = audioBuffer;
                    source.connect(audioCtx.destination);
                    
                    source.addEventListener('ended', () => {
                      playingSourcesRef.current.delete(source);
                    });
                    
                    source.start(nextStartTimeRef.current);
                    nextStartTimeRef.current += audioBuffer.duration;
                    playingSourcesRef.current.add(source);
                }

                // Handle interruptions
                if (message.serverContent?.interrupted && outputAudioContextRef.current) {
                    playingSourcesRef.current.forEach(source => source.stop());
                    playingSourcesRef.current.clear();
                    nextStartTimeRef.current = 0;
                }
            },
            onerror: (e: ErrorEvent) => {
                setStatus(`Error: ${e.message}. Please try again.`);
                console.error('Live API Error:', e);
                stopSession();
            },
            onclose: () => {
                console.log('Session closed by server.');
                if (isSessionActive) {
                   stopSession();
                }
            },
        }
      });

    } catch (err) {
      console.error('Failed to start session:', err);
      setStatus('Failed to start: Could not get microphone access.');
    }
  };

  useEffect(() => {
    // Cleanup on component unmount
    return () => {
      stopSession();
    };
  }, [stopSession]);

  return (
    <div className="flex flex-col h-full bg-gray-800 p-4">
      <div className="p-4 border-b border-gray-700 text-center">
        <h2 className="text-xl font-semibold text-gray-200">Live Voice Conversation</h2>
        <p className="text-sm text-gray-400 mt-1">{status}</p>
      </div>
      
      <div className="flex-1 overflow-y-auto my-4 p-4 bg-gray-900 rounded-lg">
        {transcripts.map((t, i) => (
          <div key={i} className={`mb-2 p-2 rounded-lg ${t.speaker === 'user' ? 'bg-blue-900/50 text-right' : 'bg-gray-700 text-left'}`}>
            <span className={`font-bold text-sm ${t.speaker === 'user' ? 'text-blue-300' : 'text-gray-300'}`}>{t.speaker === 'user' ? 'You' : 'Gemini'}: </span>
            <span className="text-gray-200">{t.text}</span>
          </div>
        ))}
        {transcripts.length === 0 && <p className="text-gray-500 text-center">Transcription will appear here...</p>}
      </div>

      <div className="flex justify-center items-center p-4 border-t border-gray-700">
        {!isSessionActive ? (
          <button onClick={startSession} className="flex items-center gap-2 bg-green-600 hover:bg-green-500 text-white font-bold py-3 px-6 rounded-full transition-colors">
            <MicIcon />
            Start Session
          </button>
        ) : (
          <button onClick={stopSession} className="flex items-center gap-2 bg-red-600 hover:bg-red-500 text-white font-bold py-3 px-6 rounded-full transition-colors">
            <StopIcon />
            Stop Session
          </button>
        )}
      </div>
    </div>
  );
};

export default VoiceChatTab;