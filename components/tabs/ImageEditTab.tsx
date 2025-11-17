import React, { useState, useRef } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { SparklesIcon, LoadingSpinner } from '../icons';

const fileToGenerativePart = async (file: File) => {
  const base64EncodedDataPromise = new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.readAsDataURL(file);
  });
  return {
    inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
  };
};

const ImageEditTab: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [originalImageUrl, setOriginalImageUrl] = useState<string | null>(null);
  const [editedImageUrl, setEditedImageUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      setOriginalImageUrl(URL.createObjectURL(file));
      setEditedImageUrl(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || !imageFile || isLoading) return;

    setIsLoading(true);
    setEditedImageUrl(null);
    setError(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
      const imagePart = await fileToGenerativePart(imageFile);
      
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [imagePart, { text: prompt }],
        },
        config: {
          responseModalities: [Modality.IMAGE],
        },
      });

      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          const base64ImageBytes: string = part.inlineData.data;
          setEditedImageUrl(`data:${part.inlineData.mimeType};base64,${base64ImageBytes}`);
          break;
        }
      }
    } catch (err) {
      console.error('Image editing error:', err);
      setError('Failed to edit the image. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <div className="flex flex-col h-full bg-gray-800">
      <div className="p-4 border-b border-gray-700">
        <h2 className="text-xl font-semibold text-gray-200">Image Editing with Nano Banana</h2>
        <p className="text-sm text-gray-400">Edit your images with simple text prompts.</p>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className="w-1/3 p-4 border-r border-gray-700 flex flex-col">
          <form onSubmit={handleSubmit} className="space-y-4 flex flex-col flex-grow">
            <div>
              <label htmlFor="imageUpload" className="block text-sm font-medium text-gray-300 mb-1">1. Upload Image</label>
              <input
                type="file"
                id="imageUpload"
                accept="image/*"
                onChange={handleFileChange}
                ref={fileInputRef}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full bg-gray-700 border border-dashed border-gray-500 rounded-lg p-4 text-center text-gray-400 hover:bg-gray-600 hover:border-gray-400 transition"
              >
                {imageFile ? imageFile.name : 'Click to select an image'}
              </button>
            </div>

            {originalImageUrl && (
                <div className="mt-2">
                    <img src={originalImageUrl} alt="Original" className="w-full rounded-md object-contain max-h-40" />
                </div>
            )}

            <div>
              <label htmlFor="prompt" className="block text-sm font-medium text-gray-300 mb-1">2. Describe your edit</label>
              <textarea
                id="prompt"
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g., Add a retro filter, or remove the car in the background"
                className="w-full bg-gray-700 border border-gray-600 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-white"
                disabled={!imageFile}
              />
            </div>
            <div className="flex-grow"></div>
            <button
              type="submit"
              className="w-full bg-blue-600 text-white py-2 rounded-lg disabled:bg-gray-500 disabled:cursor-not-allowed hover:bg-blue-500 transition-colors flex items-center justify-center mt-auto"
              disabled={isLoading || !prompt.trim() || !imageFile}
            >
              {isLoading ? <LoadingSpinner /> : <><SparklesIcon className="w-5 h-5 mr-2"/> Apply Edit</>}
            </button>
          </form>
        </div>
        <div className="flex-1 p-4 overflow-y-auto">
          {error && <div className="mb-4 p-4 bg-red-900/50 text-red-300 rounded-lg">{error}</div>}
          <div className="grid grid-cols-1 gap-4 h-full">
            <div className="bg-gray-700 rounded-lg p-2 flex flex-col items-center justify-center h-full">
              <h3 className="text-lg font-semibold text-gray-200 mb-2 self-start">Edited Image</h3>
              {isLoading && (
                <div className="text-center">
                  <LoadingSpinner />
                  <p className="mt-2 text-gray-400">Editing in progress...</p>
                </div>
              )}
              {editedImageUrl ? (
                <img src={editedImageUrl} alt="Edited" className="max-w-full max-h-full object-contain rounded-md animate-fade-in" />
              ) : (
                !isLoading && <p className="text-gray-400">Your edited image will appear here.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ImageEditTab;
