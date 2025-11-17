import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import { VideoIcon, LoadingSpinner } from '../icons';
import type { VideoAspectRatio } from '../../types';

// FIX: Define a named interface for aistudio to resolve the type conflict error.
interface AIStudio {
  hasSelectedApiKey: () => Promise<boolean>;
  openSelectKey: () => Promise<void>;
}

// Extend the Window interface to include aistudio property
declare global {
  interface Window {
    aistudio?: AIStudio;
  }
}

const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = error => reject(error);
  });
};

const VEO_LOADING_MESSAGES = [
    "Warming up the digital director's chair...",
    "Choreographing pixels into motion...",
    "Rendering the first few frames...",
    "Applying cinematic magic...",
    "Almost ready for the premiere...",
    "Final touches on the visual effects...",
];

const VideoGenTab: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>('16:9');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [apiKeySelected, setApiKeySelected] = useState(false);

  useEffect(() => {
    const checkApiKey = async () => {
      if (window.aistudio) {
        const hasKey = await window.aistudio.hasSelectedApiKey();
        setApiKeySelected(hasKey);
      } else {
        // Fallback for environments where aistudio is not available
        console.warn("aistudio not found, assuming API key is set via environment.");
        setApiKeySelected(true);
      }
    };
    checkApiKey();
  }, []);

  const handleSelectKey = async () => {
    if (window.aistudio) {
      await window.aistudio.openSelectKey();
      // Assume success to avoid race condition and allow user to proceed.
      setApiKeySelected(true);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      setImageUrl(URL.createObjectURL(file));
    }
  };

  const pollOperation = async (operation: any, ai: GoogleGenAI) => {
    let currentOperation = operation;
    let messageIndex = 0;
    while (!currentOperation.done) {
      setLoadingMessage(VEO_LOADING_MESSAGES[messageIndex % VEO_LOADING_MESSAGES.length]);
      messageIndex++;
      await new Promise(resolve => setTimeout(resolve, 10000));
      currentOperation = await ai.operations.getVideosOperation({ operation: currentOperation });
    }
    return currentOperation;
  };
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!prompt.trim() && !imageFile) || isLoading) return;
    if (!apiKeySelected) {
        setError("Please select an API key to generate videos.");
        return;
    }

    setIsLoading(true);
    setVideoUrl(null);
    setError(null);
    setLoadingMessage(VEO_LOADING_MESSAGES[0]);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
      
      const payload: any = {
        model: 'veo-3.1-fast-generate-preview',
        prompt,
        config: {
          numberOfVideos: 1,
          resolution: '720p',
          aspectRatio,
        }
      };
      
      if (imageFile) {
        payload.image = {
          imageBytes: await fileToBase64(imageFile),
          mimeType: imageFile.type,
        };
      }
      
      let operation = await ai.models.generateVideos(payload);
      operation = await pollOperation(operation, ai);
      
      const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
      if (downloadLink) {
        const videoResponse = await fetch(`${downloadLink}&key=${process.env.API_KEY as string}`);
        if (!videoResponse.ok) throw new Error("Failed to fetch generated video.");
        const videoBlob = await videoResponse.blob();
        setVideoUrl(URL.createObjectURL(videoBlob));
      } else {
        throw new Error('Video generation finished but no video URI was found.');
      }
    } catch (err: any) {
      console.error('Video generation error:', err);
      let errorMessage = 'An error occurred during video generation.';
      if (err.message?.includes('Requested entity was not found')) {
        errorMessage = 'Your API key is invalid or not found. Please select a valid key.';
        setApiKeySelected(false);
      }
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  if (!apiKeySelected) {
    return (
        <div className="flex flex-col items-center justify-center h-full text-center p-4">
            <h2 className="text-2xl font-bold mb-4">API Key Required for Veo</h2>
            <p className="text-gray-400 mb-6 max-w-md">Video generation with Veo requires a project with billing enabled. Please select your API key to proceed.</p>
            <button onClick={handleSelectKey} className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 px-4 rounded-lg">
                Select API Key
            </button>
             <p className="text-xs text-gray-500 mt-4">For more information, see the <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-400">billing documentation</a>.</p>
             {error && <p className="mt-4 text-red-400">{error}</p>}
        </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-gray-800">
      <div className="p-4 border-b border-gray-700">
        <h2 className="text-xl font-semibold text-gray-200">Video Generation with Veo</h2>
        <p className="text-sm text-gray-400">Animate images or create videos from text prompts.</p>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className="w-1/3 p-4 border-r border-gray-700 flex flex-col">
          <form onSubmit={handleSubmit} className="space-y-4 flex flex-col flex-grow">
            <div>
              <label htmlFor="imageUpload" className="block text-sm font-medium text-gray-300 mb-1">Starting Image (Optional)</label>
              <input type="file" id="imageUpload" accept="image/*" onChange={handleFileChange} ref={fileInputRef} className="hidden" />
              <button type="button" onClick={() => fileInputRef.current?.click()} className="w-full bg-gray-700 border border-dashed border-gray-500 rounded-lg p-4 text-center text-gray-400 hover:bg-gray-600">
                {imageUrl ? <img src={imageUrl} alt="Preview" className="max-h-24 mx-auto rounded"/> : 'Click to upload'}
              </button>
            </div>
            <div>
              <label htmlFor="prompt" className="block text-sm font-medium text-gray-300 mb-1">Prompt</label>
              <textarea id="prompt" rows={4} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="e.g., A majestic lion roaring on a cliff at sunset" className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-white"/>
            </div>
            <div>
              <label htmlFor="aspectRatio" className="block text-sm font-medium text-gray-300 mb-1">Aspect Ratio</label>
              <select id="aspectRatio" value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value as VideoAspectRatio)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-white">
                <option value="16:9">Widescreen (16:9)</option>
                <option value="9:16">Portrait (9:16)</option>
              </select>
            </div>
            <div className="flex-grow"></div>
            <button type="submit" className="w-full bg-blue-600 text-white py-2 rounded-lg disabled:bg-gray-500 disabled:cursor-not-allowed hover:bg-blue-500 transition-colors flex items-center justify-center mt-auto" disabled={isLoading || (!prompt.trim() && !imageFile)}>
              {isLoading ? <LoadingSpinner /> : <><VideoIcon className="w-5 h-5 mr-2"/> Generate Video</>}
            </button>
          </form>
        </div>
        <div className="flex-1 p-4 overflow-y-auto flex items-center justify-center">
          {error && <div className="p-4 bg-red-900/50 text-red-300 rounded-lg">{error}</div>}
          {isLoading ? (
            <div className="text-center">
              <LoadingSpinner />
              <p className="mt-4 text-lg text-gray-300">{loadingMessage}</p>
              <p className="text-sm text-gray-500 mt-2">Video generation can take a few minutes. Please be patient.</p>
            </div>
          ) : videoUrl ? (
            <video src={videoUrl} controls autoPlay loop className="max-w-full max-h-full rounded-lg animate-fade-in" />
          ) : !error && (
            <p className="text-gray-400">Your generated video will appear here.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default VideoGenTab;