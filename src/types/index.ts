export interface CameraPose {
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
  mode: string;
  sweep?: string; // Matterport sweep SID — required for Sweep.moveTo teleport
}

export interface Participant {
  userId: string;
  userName: string;
  avatarUrl?: string;
  isAdmin: boolean;
  pose: CameraPose | null;
  isOnline: boolean;
  isMuted?: boolean;
  isCamOff?: boolean;
}

export interface RoomConfig {
  roomId: string;
  modelId: string;
  hostId: string;
  maxParticipants: number;
}

export interface AdminEvent {
  type: 'gather' | 'follow:start' | 'follow:stop' | 'follow:pose' | 'goto' | 'kick' | 'bring';
  payload: any;
  senderId: string;
  timestamp: number;
}

export interface Reaction {
  id: string;
  userId: string;
  userName: string;
  emoji: string;
  timestamp: number;
}

export interface RoomSettings {
  avatarsEnabled: boolean;
  gazeRaysEnabled: boolean;
  spatialAudioEnabled: boolean;
  reactionsEnabled: boolean;
}

export interface RoomPin {
  id: string;
  userId: string;
  userName: string;
  text: string;
  position: { x: number; y: number; z: number };
  normal?: { x: number; y: number; z: number };
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  text: string;
  timestamp: number;
}

export interface LaserEvent {
  userId: string;
  fromPosition: { x: number; y: number; z: number };
  toPosition: { x: number; y: number; z: number };
  color: string;
}

export interface AvatarConfig {
  gltfUrl: string;
  height: number;
  scale: number;
  laserOrigin: { x: number; y: number; z: number };
}
