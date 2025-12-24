
import React, { useState, useRef, useEffect, useCallback } from 'react';
import * as THREE from 'three';
import Scene from './components/Scene';
import HandTracker from './components/HandTracker';
import { TreeState, PhotoItem, GestureData } from './types';

const App: React.FC = () => {
  const [treeState, setTreeState] = useState<TreeState>(TreeState.CLOSED);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [gesture, setGesture] = useState<GestureData>({
    type: 'NONE',
    rotation: { x: 0, y: 0, z: 0 },
    position: { x: 0, y: 0 },
    scale: 1.0
  });
  const [focusedPhotoId, setFocusedPhotoId] = useState<string | null>(null);
  
  // Track which photos have been shown to avoid repeats
  const shownPhotoIds = useRef<Set<string>>(new Set());

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;

    const loader = new THREE.TextureLoader();
    Array.from(files).forEach((file) => {
      const url = URL.createObjectURL(file as File);
      loader.load(url, (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.needsUpdate = true;
        
        setPhotos((prev) => [
          ...prev,
          { id: Math.random().toString(36).substr(2, 9), url, texture }
        ]);
      });
    });
  };

  const selectRandomPhoto = useCallback(() => {
    if (photos.length === 0) return;

    // Filter out photos that have already been shown
    let available = photos.filter(p => !shownPhotoIds.current.has(p.id));

    // If all photos have been shown, reset the pool
    if (available.length === 0) {
      shownPhotoIds.current.clear();
      available = [...photos];
    }

    const randomIndex = Math.floor(Math.random() * available.length);
    const selected = available[randomIndex];
    
    shownPhotoIds.current.add(selected.id);
    setFocusedPhotoId(selected.id);
    setTreeState(TreeState.PHOTO_FOCUS);
  }, [photos]);

  const onGestureUpdate = useCallback((data: GestureData) => {
    setGesture(data);
    
    if (data.type === 'FIST') {
      setTreeState(TreeState.CLOSED);
      setFocusedPhotoId(null);
    } else if (data.type === 'OPEN') {
      setTreeState(TreeState.EXPLODED);
      setFocusedPhotoId(null);
    }
    // PINCH logic is handled via the Scene callback to ensure it only triggers on state change
  }, []);

  return (
    <div className="relative w-full h-screen bg-[#050505] overflow-hidden">
      <Scene 
        treeState={treeState} 
        photos={photos} 
        gesture={gesture}
        focusedPhotoId={focusedPhotoId}
        onGrabTriggered={selectRandomPhoto}
      />

      <HandTracker onGestureUpdate={onGestureUpdate} />

      <div className="absolute top-0 left-0 p-8 z-10 w-full flex justify-between items-start pointer-events-none">
        <div className="pointer-events-auto glass-ui p-6 rounded-2xl shadow-2xl max-w-xs">
          <h1 className="text-2xl font-bold mb-2 text-yellow-400">Cinematic Xmas</h1>
          <p className="text-xs text-gray-300 mb-4 uppercase tracking-widest font-semibold">Gesture Control Tree</p>
          
          <div className="space-y-4">
            <div>
              <label className="block text-[10px] text-yellow-600 mb-1">UPLOAD MEMORIES</label>
              <input 
                type="file" 
                multiple 
                accept="image/*" 
                onChange={handleFileUpload}
                className="block w-full text-xs text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-yellow-500 file:text-black hover:file:bg-yellow-400 cursor-pointer"
              />
            </div>
            
            <div className="pt-4 border-t border-yellow-900/50">
              <h3 className="text-[10px] text-yellow-600 mb-2 font-bold">GESTURE GUIDE</h3>
              <ul className="text-[11px] space-y-2 text-gray-300">
                <li>✊ <span className="text-yellow-400">Fist:</span> Close Tree</li>
                <li>🖐️ <span className="text-yellow-400">Open:</span> Explode Cloud</li>
                <li>👌 <span className="text-yellow-400">Pinch:</span> Random Photo Focus</li>
                <li>🔄 <span className="text-yellow-400">Hand Dist:</span> Zoom In/Out</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-col items-end gap-2">
            <div className="glass-ui px-4 py-2 rounded-full text-xs flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${gesture.type !== 'NONE' ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></div>
                <span className="text-white font-mono">{gesture.type || 'CALIBRATING...'}</span>
            </div>
            <div className="glass-ui px-4 py-2 rounded-full text-xs text-yellow-400 font-mono">
                {treeState}
            </div>
        </div>
      </div>

      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-[10px] text-yellow-800/60 uppercase tracking-[0.3em] font-light">
          Built with Three.js & MediaPipe
      </div>
    </div>
  );
};

export default App;
