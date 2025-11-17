import type React from 'react';

export enum TabID {
  CHAT = 'chat',
  SEARCH = 'search',
  MAPS = 'maps',
  IMAGE_GEN = 'image_gen',
  IMAGE_EDIT = 'image_edit',
  VIDEO_GEN = 'video_gen',
  VOICE_CHAT = 'voice_chat',
}

export interface Tab {
  id: TabID;
  title: string;
  icon: React.ReactNode;
  component: React.ComponentType;
}

export interface ChatMessage {
  role: 'user' | 'model' | 'system';
  content: string;
  sources?: GroundingSource[];
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export type AspectRatio = "1:1" | "16:9" | "9:16" | "4:3" | "3:4";
export type VideoAspectRatio = "16:9" | "9:16";

export interface GroundingChunk {
  web?: {
    // FIX: Make properties optional to match @google/genai library types.
    uri?: string;
    title?: string;
  };
  maps?: {
    // FIX: Make properties optional to match @google/genai library types.
    uri?: string;
    title?: string;
    placeAnswerSources?: {
        reviewSnippets: {
            uri: string;
            title: string;
        }[];
    }[]
  };
}