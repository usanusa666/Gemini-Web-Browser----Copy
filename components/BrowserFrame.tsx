import React, { useState } from 'react';
import type { Tab } from '../types';
import { TabID } from '../types';
import { ChatIcon, ImageIcon, MapPinIcon, MicIcon, SearchIcon, SparklesIcon, VideoIcon } from './icons';

// Lazy load components for better initial load time
const ChatTab = React.lazy(() => import('./tabs/ChatTab'));
const SearchTab = React.lazy(() => import('./tabs/SearchTab'));
const MapsTab = React.lazy(() => import('./tabs/MapsTab'));
const ImageGenTab = React.lazy(() => import('./tabs/ImageGenTab'));
const ImageEditTab = React.lazy(() => import('./tabs/ImageEditTab'));
const VideoGenTab = React.lazy(() => import('./tabs/VideoGenTab'));
const VoiceChatTab = React.lazy(() => import('./tabs/VoiceChatTab'));


const TABS: Tab[] = [
  { id: TabID.CHAT, title: 'Chat', icon: <ChatIcon />, component: ChatTab },
  { id: TabID.SEARCH, title: 'Search', icon: <SearchIcon />, component: SearchTab },
  { id: TabID.MAPS, title: 'Maps', icon: <MapPinIcon />, component: MapsTab },
  { id: TabID.IMAGE_GEN, title: 'Generate Image', icon: <ImageIcon />, component: ImageGenTab },
  { id: TabID.IMAGE_EDIT, title: 'Edit Image', icon: <SparklesIcon />, component: ImageEditTab },
  { id: TabID.VIDEO_GEN, title: 'Generate Video', icon: <VideoIcon />, component: VideoGenTab },
  { id: TabID.VOICE_CHAT, title: 'Voice Chat', icon: <MicIcon />, component: VoiceChatTab },
];

const BrowserFrame: React.FC = () => {
  const [activeTabId, setActiveTabId] = useState<TabID>(TabID.CHAT);

  const ActiveComponent = TABS.find(tab => tab.id === activeTabId)?.component;

  return (
    <div className="flex flex-col h-full bg-gray-800 rounded-lg border border-gray-700 shadow-2xl m-2 md:m-4">
      <div className="flex items-center bg-gray-900/80 backdrop-blur-sm border-b border-gray-700 p-2">
        <div className="flex space-x-2">
          <div className="w-3 h-3 rounded-full bg-red-500"></div>
          <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
          <div className="w-3 h-3 rounded-full bg-green-500"></div>
        </div>
      </div>
      <div className="flex flex-1 overflow-hidden">
        <aside className="w-48 bg-gray-800 border-r border-gray-700 p-2 overflow-y-auto">
          <nav className="flex flex-col space-y-1">
            {TABS.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTabId(tab.id)}
                className={`flex items-center space-x-3 px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                  activeTabId === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                }`}
              >
                {tab.icon}
                <span>{tab.title}</span>
              </button>
            ))}
          </nav>
        </aside>
        <main className="flex-1 flex flex-col bg-gray-900 overflow-hidden">
          <React.Suspense fallback={
            <div className="flex-1 flex items-center justify-center">
              <div className="text-gray-400">Loading...</div>
            </div>
          }>
            {ActiveComponent && <ActiveComponent />}
          </React.Suspense>
        </main>
      </div>
    </div>
  );
};

export default BrowserFrame;
