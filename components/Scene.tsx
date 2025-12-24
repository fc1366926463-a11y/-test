
import React, { useRef, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { EffectComposer, Bloom, Noise, Vignette } from '@react-three/postprocessing';
import { TreeState, PhotoItem, GestureData } from '../types';

const COLORS = {
  MATTE_GREEN: '#1b4d3e',
  METAL_GOLD: '#ffd700',
  XMAS_RED: '#d42426',
  BORDER_GOLD: '#ffdf00',
};

interface SceneProps {
  treeState: TreeState;
  photos: PhotoItem[];
  gesture: GestureData;
  focusedPhotoId: string | null;
  onGrabTriggered: () => void;
}

const TreeElement: React.FC<{
  type: 'sphere' | 'box' | 'cylinder';
  initialPos: THREE.Vector3;
  explodedPos: THREE.Vector3;
  state: TreeState;
  color: string;
  isAnyPhotoFocused: boolean;
}> = ({ type, initialPos, explodedPos, state, color, isAnyPhotoFocused }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const currentPos = useRef(new THREE.Vector3().copy(initialPos));
  const targetPos = useRef(new THREE.Vector3());

  useFrame((_, delta) => {
    if (!meshRef.current || !matRef.current) return;

    if (state === TreeState.CLOSED) {
      targetPos.current.copy(initialPos);
    } else {
      targetPos.current.copy(explodedPos);
    }

    currentPos.current.lerp(targetPos.current, delta * 3);
    meshRef.current.position.copy(currentPos.current);
    
    const targetScale = isAnyPhotoFocused ? 0.0001 : 1;
    meshRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), delta * 8);
    matRef.current.opacity = THREE.MathUtils.lerp(matRef.current.opacity, isAnyPhotoFocused ? 0 : 1, delta * 8);

    if (!isAnyPhotoFocused) {
      meshRef.current.rotation.y += delta * 0.3;
      meshRef.current.rotation.x += delta * 0.1;
    }
  });

  return (
    <mesh ref={meshRef} castShadow>
      {type === 'sphere' && <sphereGeometry args={[0.18, 16, 16]} />}
      {type === 'box' && <boxGeometry args={[0.25, 0.25, 0.25]} />}
      {type === 'cylinder' && <cylinderGeometry args={[0.04, 0.04, 0.35, 8]} />}
      <meshPhysicalMaterial 
        ref={matRef}
        color={color} 
        metalness={type === 'cylinder' ? 0.9 : 0.4} 
        roughness={type === 'cylinder' ? 0.1 : 0.8}
        emissive={color}
        emissiveIntensity={0.15}
        transparent={true}
      />
    </mesh>
  );
};

const PhotoPlane: React.FC<{
  photo: PhotoItem;
  initialPos: THREE.Vector3;
  explodedPos: THREE.Vector3;
  state: TreeState;
  isFocused: boolean;
  isAnyOtherFocused: boolean;
}> = ({ photo, initialPos, explodedPos, state, isFocused, isAnyOtherFocused }) => {
  const groupRef = useRef<THREE.Group>(null);
  const meshMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const borderMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const currentPos = useRef(new THREE.Vector3().copy(initialPos));
  const targetPos = useRef(new THREE.Vector3());
  const targetScale = useRef(new THREE.Vector3(1, 1, 1));

  const imageAspect = useMemo(() => {
    if (photo.texture?.image) {
      return photo.texture.image.width / photo.texture.image.height;
    }
    return 1;
  }, [photo.texture]);

  useFrame((stateObj, delta) => {
    if (!groupRef.current || !meshMatRef.current || !borderMatRef.current) return;

    if (isFocused) {
      const camera = stateObj.camera;
      const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      
      // POSITION: HUD position directly centered in camera frustum at distance 4
      targetPos.current.copy(camera.position).add(camDir.multiplyScalar(4)); 
      
      // SCALE: Adjusted to 1/3 of screen height. 
      // At dist 4, FOV 45, visible height is ~3.31. 1/3 of that is ~1.1
      const targetHeight = 1.1;
      const targetWidth = targetHeight * imageAspect;
      targetScale.current.set(targetWidth, targetHeight, 1); 
      
      groupRef.current.quaternion.slerp(camera.quaternion, delta * 15);
      borderMatRef.current.opacity = THREE.MathUtils.lerp(borderMatRef.current.opacity, 1, delta * 10);
      meshMatRef.current.opacity = THREE.MathUtils.lerp(meshMatRef.current.opacity, 1, delta * 10);
    } else {
      const hideFactor = isAnyOtherFocused ? 0 : 1;
      const borderVisibility = (state === TreeState.CLOSED) ? 0 : hideFactor;
      
      if (state === TreeState.CLOSED) {
        targetPos.current.copy(initialPos);
        targetScale.current.set(0.9 * hideFactor * imageAspect, 0.9 * hideFactor, 1);
        groupRef.current.rotation.set(0, Math.atan2(initialPos.x, initialPos.z), 0);
      } else {
        targetPos.current.copy(explodedPos);
        targetScale.current.set(2.2 * hideFactor * imageAspect, 2.2 * hideFactor, 1);
        groupRef.current.rotation.y += delta * 0.2;
      }
      
      meshMatRef.current.opacity = THREE.MathUtils.lerp(meshMatRef.current.opacity, hideFactor, delta * 10);
      borderMatRef.current.opacity = THREE.MathUtils.lerp(borderMatRef.current.opacity, borderVisibility, delta * 10);
    }

    const lerpSpeed = isFocused ? 14 : 6;
    currentPos.current.lerp(targetPos.current, delta * lerpSpeed);
    groupRef.current.position.copy(currentPos.current);
    groupRef.current.scale.lerp(targetScale.current, delta * lerpSpeed);
  });

  return (
    <group ref={groupRef}>
      <mesh scale={[1.05, 1.05, 1]}>
        <planeGeometry args={[1, 1]} />
        <meshStandardMaterial 
          ref={borderMatRef}
          color={COLORS.BORDER_GOLD} 
          metalness={1} 
          roughness={0.1} 
          emissive={COLORS.BORDER_GOLD} 
          emissiveIntensity={isFocused ? 3 : 0.6} 
          transparent={true}
        />
      </mesh>
      
      <mesh position={[0, 0, 0.02]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial 
          ref={meshMatRef}
          map={photo.texture} 
          side={THREE.DoubleSide} 
          transparent={true}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};

const SceneContent: React.FC<SceneProps> = ({ treeState, photos, gesture, focusedPhotoId, onGrabTriggered }) => {
  const { camera } = useThree();
  const lastGestureType = useRef<string>('NONE');
  const baseDistance = 22;

  const treeElements = useMemo(() => {
    const items = [];
    const count = 160;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const angle = i * 0.6;
      const radius = (1 - t) * 4.5;
      const y = t * 11 - 5.5;
      const initialPos = new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      const explodedPos = new THREE.Vector3((Math.random() - 0.5) * 32, (Math.random() - 0.5) * 28, (Math.random() - 0.5) * 32);
      const type = i % 3 === 0 ? 'sphere' : i % 3 === 1 ? 'box' : 'cylinder';
      const color = i % 5 === 0 ? COLORS.XMAS_RED : i % 2 === 0 ? COLORS.METAL_GOLD : COLORS.MATTE_GREEN;
      items.push({ type, initialPos, explodedPos, color, id: i });
    }
    return items;
  }, []);

  const photoLayouts = useMemo(() => {
    return photos.map((photo, i) => {
      const t = photos.length > 1 ? i / (photos.length - 1) : 0.5;
      const angle = i * 2.1;
      const radius = (1 - t) * 3.5 + 0.8;
      const initialPos = new THREE.Vector3(
        Math.cos(angle) * radius, 
        t * 8.7 - 4.5, 
        Math.sin(angle) * radius
      );
      const explodedPos = new THREE.Vector3((Math.random() - 0.5) * 24, (Math.random() - 0.5) * 24, (Math.random() - 0.5) * 24);
      return { id: photo.id, initialPos, explodedPos };
    });
  }, [photos]);

  useFrame((state, delta) => {
    if (gesture.type === 'PINCH' && lastGestureType.current !== 'PINCH' && treeState === TreeState.EXPLODED && !focusedPhotoId) {
      if (photos.length > 0) {
        onGrabTriggered();
      }
    }
    lastGestureType.current = gesture.type;

    if (focusedPhotoId) {
      const targetX = gesture.rotation.y * 0.4;
      const targetY = gesture.rotation.x * 0.4 + 2;
      camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetX, delta * 3);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetY, delta * 3);
      camera.lookAt(0, 0, 0);
    } else if (treeState === TreeState.EXPLODED) {
      if (gesture.type !== 'NONE') {
        const targetX = gesture.rotation.y * 16;
        const targetY = gesture.rotation.x * 12 + 2;
        const targetDist = baseDistance / Math.max(gesture.scale, 0.5);
        const currentDir = new THREE.Vector3().copy(camera.position).normalize();
        const targetPos = currentDir.multiplyScalar(targetDist);
        targetPos.x = targetX;
        targetPos.y = targetY;
        camera.position.lerp(targetPos, delta * 2.5);
      }
      camera.lookAt(0, 0, 0);
    } else if (treeState === TreeState.CLOSED) {
      camera.position.lerp(new THREE.Vector3(0, 2, 22), delta * 2);
      camera.lookAt(0, 0, 0);
    }
  });

  return (
    <>
      <ambientLight intensity={focusedPhotoId ? 0.2 : 0.4} />
      <pointLight position={[10, 15, 10]} intensity={focusedPhotoId ? 1 : 4} color={COLORS.METAL_GOLD} />
      <pointLight position={[-10, 5, -10]} intensity={focusedPhotoId ? 0.5 : 3} color={COLORS.XMAS_RED} />
      <spotLight position={[0, 20, 0]} angle={0.5} penumbra={1} intensity={focusedPhotoId ? 1 : 6} color="#ffffff" castShadow />

      {!focusedPhotoId && <Stars radius={120} depth={50} count={8000} factor={4} saturation={0} fade speed={2} />}

      {treeElements.map((el) => (
        <TreeElement 
          key={el.id} 
          type={el.type as any} 
          initialPos={el.initialPos} 
          explodedPos={el.explodedPos} 
          state={treeState} 
          color={el.color} 
          isAnyPhotoFocused={!!focusedPhotoId}
        />
      ))}

      {photos.map((photo, idx) => {
        const layout = photoLayouts[idx];
        if (!layout) return null;
        return (
          <PhotoPlane 
            key={photo.id}
            photo={photo}
            initialPos={layout.initialPos}
            explodedPos={layout.explodedPos}
            state={treeState}
            isFocused={focusedPhotoId === photo.id}
            isAnyOtherFocused={focusedPhotoId !== null && focusedPhotoId !== photo.id}
          />
        );
      })}

      <mesh position={[0, 5.8, 0]} visible={!focusedPhotoId}>
        <octahedronGeometry args={[0.7, 0]} />
        <meshStandardMaterial 
          color={COLORS.METAL_GOLD} 
          emissive={COLORS.METAL_GOLD} 
          emissiveIntensity={treeState === TreeState.CLOSED ? 15 : 5} 
        />
      </mesh>

      <EffectComposer multisampling={4}>
        <Bloom luminanceThreshold={0.25} luminanceSmoothing={0.9} intensity={focusedPhotoId ? 0.8 : 3.0} />
        <Noise opacity={0.05} />
        <Vignette eskil={false} offset={0.1} darkness={1.6} />
      </EffectComposer>
    </>
  );
};

const Scene: React.FC<SceneProps> = (props) => {
  return (
    <Canvas shadows className="w-full h-full" dpr={[1, 2]}>
      <PerspectiveCamera makeDefault position={[0, 2, 22]} fov={45} />
      <SceneContent {...props} />
      <OrbitControls 
        enableZoom={true} 
        enablePan={false} 
        maxDistance={65} 
        minDistance={5} 
        enabled={props.gesture.type === 'NONE' && !props.focusedPhotoId}
      />
      <color attach="background" args={['#010101']} />
      <fog attach="fog" args={['#010101', 25, 110]} />
    </Canvas>
  );
};

export default Scene;
