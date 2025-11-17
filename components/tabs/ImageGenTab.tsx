import React, { useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import { ImageIcon, LoadingSpinner } from '../icons';
import type { AspectRatio } from '../../types';

const aspectRatios: { value: AspectRatio; label: string }[] = [
  { value: '1:1', label: 'Square (1:1)' },
  { value: '16:9', label: 'Widescreen (16:9)' },
  { value: '9:16', label: 'Portrait (9:16)' },
  { value: '4:3', label: 'Landscape (4:3)' },
  { value: '3:4', label: 'Tall (3:4)' },
];

const ImageGenTab: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('1:1');
  const [isLoading, setIsLoading] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isLoading) return;

    setIsLoading(true);
    setImages([]);
    setError(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
      const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt,
        config: {
          numberOfImages: 4,
          outputMimeType: 'image/jpeg',
          aspectRatio,
        },
      });

      const generatedImages = response.generatedImages.map(
        (img) => `data:image/jpeg;base64,${img.image.imageBytes}`
      );
      setImages(generatedImages);
    } catch (err) {
      console.error('Image generation error:', err);
      setError('Failed to generate images. Please try a different prompt.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-800">
      <div className="p-4 border-b border-gray-700">
        <h2 className="text-xl font-semibold text-gray-200">Image Generation with Imagen 4.0</h2>
        <p className="text-sm text-gray-400">Create high-quality images from text prompts.</p>
      </div>

      <div className="p-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="prompt" className="block text-sm font-medium text-gray-300 mb-1">Prompt</label>
            <textarea
              id="prompt"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., A photo of an astronaut riding a horse on Mars"
              className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-white"
            />
          </div>
          <div>
            <label htmlFor="aspectRatio" className="block text-sm font-medium text-gray-300 mb-1">Aspect Ratio</label>
            <select
              id="aspectRatio"
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
              className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-white"
            >
              {aspectRatios.map((ar) => (
                <option key={ar.value} value={ar.value}>{ar.label}</option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="w-full bg-blue-600 text-white py-2 rounded-lg disabled:bg-gray-500 disabled:cursor-not-allowed hover:bg-blue-500 transition-colors flex items-center justify-center"
            disabled={isLoading || !prompt.trim()}
          >
            {isLoading ? <LoadingSpinner /> : <><ImageIcon className="w-5 h-5 mr-2"/> Generate</>}
          </button>
        </form>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {error && <div className="p-4 bg-red-900/50 text-red-300 rounded-lg">{error}</div>}
        {isLoading && (
            <div className="text-center py-10">
                <LoadingSpinner />
                <p className="mt-2 text-gray-400">Generating images...</p>
            </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {images.map((imgSrc, index) => (
            <div key={index} className="bg-gray-700 rounded-lg overflow-hidden animate-fade-in">
              <img src={imgSrc} alt={`Generated image ${index + 1}`} className="w-full h-full object-cover"/>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ImageGenTab;
