
export enum TreeState {
  CLOSED = 'CLOSED',
  EXPLODED = 'EXPLODED',
  PHOTO_FOCUS = 'PHOTO_FOCUS'
}

export interface PhotoItem {
  id: string;
  url: string;
  texture: any; // THREE.Texture
}

export interface GestureData {
  type: 'FIST' | 'OPEN' | 'PINCH' | 'NONE';
  rotation: { x: number; y: number; z: number };
  position: { x: number; y: number };
  scale: number; // New: represents hand distance/size for zooming
}
