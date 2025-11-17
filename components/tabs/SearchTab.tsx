import React, { useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import { SearchIcon, LoadingSpinner } from '../icons';
import type { ChatMessage, GroundingChunk } from '../../types';

const SearchTab: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<ChatMessage | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isLoading) return;

    setIsLoading(true);
    setResult(null);
    setError(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const text = response.text;
      const groundingChunks: GroundingChunk[] = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const sources = groundingChunks
        .map(chunk => chunk.web)
        .filter((web): web is { uri: string; title: string } => !!web && !!web.uri && !!web.title);

      setResult({ role: 'model', content: text, sources });

    } catch (err) {
      console.error('Google Search grounding error:', err);
      setError('An error occurred while searching. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <div className="flex flex-col h-full bg-gray-800">
      <div className="p-4 border-b border-gray-700">
        <h2 className="text-xl font-semibold text-gray-200">Search with Google Grounding</h2>
        <p className="text-sm text-gray-400">Get up-to-date information from the web.</p>
      </div>
      
      <div className="p-4">
        <form onSubmit={handleSearch} className="flex items-center gap-2">
          <div className="relative flex-grow">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask anything..."
              className="w-full bg-gray-700 border border-gray-600 rounded-full py-2 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500 text-white"
            />
          </div>
          <button
            type="submit"
            className="bg-blue-600 text-white px-4 py-2 rounded-full disabled:bg-gray-500 disabled:cursor-not-allowed hover:bg-blue-500 transition-colors flex items-center justify-center"
            disabled={isLoading || !prompt.trim()}
          >
            {isLoading ? <LoadingSpinner /> : 'Search'}
          </button>
        </form>
      </div>
      
      <div className="flex-1 overflow-y-auto px-4 pb-4">
        {isLoading && (
          <div className="text-center py-10">
            <LoadingSpinner />
            <p className="mt-2 text-gray-400">Searching the web...</p>
          </div>
        )}
        {error && <div className="p-4 bg-red-900/50 text-red-300 rounded-lg">{error}</div>}
        {result && (
          <div className="bg-gray-700 rounded-lg p-4 animate-fade-in">
            <h3 className="text-lg font-semibold text-gray-100 mb-2">Response:</h3>
            <p className="text-gray-300 whitespace-pre-wrap">{result.content}</p>
            {result.sources && result.sources.length > 0 && (
              <div className="mt-6">
                <h4 className="text-md font-semibold text-gray-200 mb-2 border-t border-gray-600 pt-4">Sources:</h4>
                <ul className="list-disc list-inside space-y-1">
                  {result.sources.map((source, index) => (
                    <li key={index}>
                      <a
                        href={source.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-400 hover:text-blue-300 hover:underline"
                      >
                        {source.title || source.uri}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default SearchTab;
