
import React, { useEffect, useRef } from 'react';
import { GestureData } from '../types';

declare global {
  interface Window {
    Hands: any;
    Camera: any;
  }
}

interface Props {
  onGestureUpdate: (data: GestureData) => void;
}

const HandTracker: React.FC<Props> = ({ onGestureUpdate }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const handsRef = useRef<any>(null);
  const cameraRef = useRef<any>(null);
  const isDestroyed = useRef(false);

  useEffect(() => {
    isDestroyed.current = false;
    
    const initHandTracking = () => {
      if (isDestroyed.current) return;
      
      if (!window.Hands || !window.Camera) {
        setTimeout(initHandTracking, 500);
        return;
      }

      try {
        const hands = new window.Hands({
          locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
        });

        hands.setOptions({
          maxNumHands: 1,
          modelComplexity: 1,
          minDetectionConfidence: 0.7,
          minTrackingConfidence: 0.7
        });

        hands.onResults((results: any) => {
          if (isDestroyed.current) return;
          
          if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
            const landmarks = results.multiHandLandmarks[0];
            const gesture = detectGesture(landmarks);
            const wrist = landmarks[0];
            const middleMcp = landmarks[9];
            
            // Calculate distance as a proxy for depth (z distance to camera)
            const handSize = Math.hypot(wrist.x - middleMcp.x, wrist.y - middleMcp.y);
            
            // Map handSize (typically 0.05 to 0.3) to a scale factor.
            // 0.15 is roughly "normal" distance.
            const rawScale = handSize / 0.15;
            const normalizedScale = Math.min(Math.max(rawScale, 0.4), 2.5);

            const rotY = (wrist.x - 0.5) * 2;
            const rotX = (wrist.y - 0.5) * 2;
            
            onGestureUpdate({
              type: gesture,
              rotation: { x: rotX, y: rotY, z: 0 },
              position: { x: wrist.x, y: wrist.y },
              scale: normalizedScale
            });
          } else {
            onGestureUpdate({
              type: 'NONE',
              rotation: { x: 0, y: 0, z: 0 },
              position: { x: 0.5, y: 0.5 },
              scale: 1.0
            });
          }
        });

        handsRef.current = hands;

        if (videoRef.current) {
          const camera = new window.Camera(videoRef.current, {
            onFrame: async () => {
              if (handsRef.current && !isDestroyed.current) {
                try {
                  await handsRef.current.send({ image: videoRef.current! });
                } catch (e) {
                  console.warn("MediaPipe send error:", e);
                }
              }
            },
            width: 640,
            height: 480
          });
          cameraRef.current = camera;
          camera.start().catch((err: any) => console.error("Camera start failed:", err));
        }
      } catch (err) {
        console.error("Initialization error:", err);
      }
    };

    const detectGesture = (landmarks: any[]): 'FIST' | 'OPEN' | 'PINCH' | 'NONE' => {
      const getDist = (p1: any, p2: any) => Math.hypot(p1.x - p2.x, p1.y - p2.y);
      const thumbTip = landmarks[4];
      const indexTip = landmarks[8];
      const middleTip = landmarks[12];
      const ringTip = landmarks[16];
      const pinkyTip = landmarks[20];
      const wrist = landmarks[0];
      
      const pinchDist = getDist(thumbTip, indexTip);
      const isPinching = pinchDist < 0.08;

      const fingersExtended = [
        getDist(indexTip, wrist) > 0.2,
        getDist(middleTip, wrist) > 0.2,
        getDist(ringTip, wrist) > 0.2,
        getDist(pinkyTip, wrist) > 0.2,
      ];
      
      const extendedCount = fingersExtended.filter(Boolean).length;

      if (isPinching) return 'PINCH';
      if (extendedCount <= 1) return 'FIST';
      if (extendedCount >= 3) return 'OPEN';
      return 'NONE';
    };

    initHandTracking();

    return () => {
      isDestroyed.current = true;
      if (cameraRef.current) {
        cameraRef.current.stop();
        cameraRef.current = null;
      }
      if (handsRef.current) {
        const h = handsRef.current;
        handsRef.current = null;
        try {
          h.close();
        } catch (e) {}
      }
    };
  }, [onGestureUpdate]);

  return (
    <div className="fixed bottom-4 right-4 w-48 h-36 rounded-xl overflow-hidden border-2 border-yellow-500/30 opacity-40 hover:opacity-100 transition-opacity z-20 pointer-events-none">
      <video ref={videoRef} className="w-full h-full object-cover mirror" playsInline muted />
      <style>{`.mirror { transform: scaleX(-1); }`}</style>
    </div>
  );
};

export default HandTracker;
