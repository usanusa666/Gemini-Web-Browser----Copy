import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { Chat } from '@google/genai';
import { GoogleGenAI } from '@google/genai';
import { SendIcon, ThinkingIcon, SparklesIcon, LoadingSpinner } from '../icons';
import type { ChatMessage } from '../../types';

const ChatTab: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'model', content: "Hello! I'm Gemini. How can I assist you today?" },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isThinkingMode, setIsThinkingMode] = useState(false);
  const chatRef = useRef<Chat | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const initializeChat = useCallback(() => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
      const model = isThinkingMode ? 'gemini-2.5-pro' : 'gemini-2.5-flash';
      const config = isThinkingMode ? { thinkingConfig: { thinkingBudget: 32768 } } : {};
      
      chatRef.current = ai.chats.create({
        model,
        config,
        history: messages
          .filter(m => m.role !== 'system')
          .map(m => ({
            role: m.role,
            parts: [{ text: m.content }],
          })),
      });
    } catch (error) {
      console.error("Failed to initialize chat:", error);
      setMessages(prev => [...prev, {role: 'system', content: 'Error: Could not initialize chat. Please check your API key.'}]);
    }
  }, [isThinkingMode, messages]);

  useEffect(() => {
    initializeChat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isThinkingMode]);


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: ChatMessage = { role: 'user', content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);
    
    // Add a placeholder for the model's response
    setMessages(prev => [...prev, { role: 'model', content: '' }]);

    try {
      if (!chatRef.current) {
        initializeChat();
      }
      if (!chatRef.current) {
        throw new Error("Chat not initialized");
      }

      const stream = await chatRef.current.sendMessageStream({ message: input });

      for await (const chunk of stream) {
        const chunkText = chunk.text;
        setMessages(prev => {
          const newMessages = [...prev];
          newMessages[newMessages.length - 1].content += chunkText;
          return newMessages;
        });
      }
    } catch (error) {
      console.error('Error sending message:', error);
       setMessages(prev => {
          const newMessages = [...prev];
          newMessages[newMessages.length - 1].content = 'Sorry, I encountered an error. Please try again.';
          return newMessages;
        });
    } finally {
      setIsLoading(false);
    }
  };
  
  const Message = ({ msg }: { msg: ChatMessage }) => {
    const isModel = msg.role === 'model';
    if (msg.role === 'system') {
        return <div className="text-center text-sm text-red-400 py-2">{msg.content}</div>;
    }
    return (
      <div className={`flex gap-3 my-4 ${!isModel && 'flex-row-reverse'}`}>
        <div className={`w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center ${isModel ? 'bg-blue-600' : 'bg-gray-600'}`}>
          {isModel ? <SparklesIcon className="w-6 h-6" /> : 'U'}
        </div>
        <div className={`p-3 rounded-lg max-w-xl ${isModel ? 'bg-gray-700 text-gray-200' : 'bg-blue-700 text-white'}`}>
          <p className="whitespace-pre-wrap">{msg.content}</p>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full p-4 bg-gray-800">
      <div className="flex-1 overflow-y-auto pr-2">
        {messages.map((msg, index) => (
          <Message key={index} msg={msg} />
        ))}
        {isLoading && messages[messages.length-1].role !== 'model' && (
             <div className="flex gap-3 my-4">
                <div className="w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center bg-blue-600">
                    <SparklesIcon className="w-6 h-6" />
                </div>
                <div className="p-3 rounded-lg bg-gray-700 text-gray-200 flex items-center">
                    <LoadingSpinner />
                    <span className="ml-2">Thinking...</span>
                </div>
            </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      <div className="mt-4 border-t border-gray-700 pt-4">
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <button 
            type="button"
            onClick={() => setIsThinkingMode(!isThinkingMode)}
            className={`p-2 rounded-full transition-colors ${isThinkingMode ? 'bg-purple-600 text-white' : 'bg-gray-600 text-gray-300 hover:bg-gray-500'}`}
            title={isThinkingMode ? "Thinking Mode ON (Gemini 2.5 Pro)" : "Thinking Mode OFF (Gemini 2.5 Flash)"}
            >
            <ThinkingIcon className="w-6 h-6" />
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message here..."
            className="flex-1 bg-gray-700 border border-gray-600 rounded-full py-2 px-4 focus:outline-none focus:ring-2 focus:ring-blue-500 text-white"
            disabled={isLoading}
          />
          <button
            type="submit"
            className="bg-blue-600 text-white p-2 rounded-full disabled:bg-gray-500 disabled:cursor-not-allowed hover:bg-blue-500 transition-colors"
            disabled={isLoading || !input.trim()}
          >
            {isLoading ? <LoadingSpinner/> : <SendIcon className="w-6 h-6" />}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChatTab;
