import React, { useRef, useState, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Particles } from './Particles';
import { useUniverseStore } from '../store';
import { socket } from '../socket';

export function Scene() {
  const { viewport, camera, clock } = useThree();
  const cursorRef = useRef(new THREE.Vector3());
  const users = useUniverseStore(state => state.users);
  const myId = useUniverseStore(state => state.myId);
  const config = useUniverseStore(state => state.config);
  const orbitMode = useUniverseStore(state => state.orbitMode);
  const ambientLightRef = useRef<THREE.AmbientLight>(null);
  const lastEmitRef = useRef<number>(0);

  const shakeRef = useRef<number>(0);
  const previousShakeOffset = useRef(new THREE.Vector3(0, 0, 0));

  // Trigger shake on config changes (universe mutation)
  useEffect(() => {
    shakeRef.current = 2.0; // Strong shake on mutation
  }, [config]);

  // Trigger shake on click
  useEffect(() => {
    const handleClick = () => {
      // Additive shake up to a maximum
      shakeRef.current = Math.min(shakeRef.current + 0.5, 2.5);
    };
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, []);

  // Animate camera subtly and apply shake
  useFrame((state, delta) => {
    // Revert previous shake offset so it doesn't accumulate and conflict with OrbitControls
    camera.position.x -= previousShakeOffset.current.x;
    camera.position.y -= previousShakeOffset.current.y;
    camera.position.z -= previousShakeOffset.current.z;

    const t = clock.getElapsedTime();
    if (!orbitMode) {
      camera.position.x = Math.sin(t * 0.1) * 2;
      camera.position.y = Math.cos(t * 0.1) * 2;
      camera.lookAt(0, 0, 0);
    }

    // Calculate new shake modulated by universe stats
    let shakeX = 0;
    let shakeY = 0;
    let shakeZ = 0;

    if (shakeRef.current > 0) {
      const freq = 20 + config.speed * 10 + config.turbulence * 5;
      shakeX = (Math.sin(t * freq) + Math.cos(t * freq * 0.8)) * shakeRef.current * 0.1;
      shakeY = (Math.cos(t * freq * 0.9) + Math.sin(t * freq * 1.1)) * shakeRef.current * 0.1;
      shakeZ = (Math.sin(t * freq * 0.85) + Math.cos(t * freq * 0.95)) * shakeRef.current * 0.1;

      shakeRef.current = Math.max(0, shakeRef.current - delta * (2.0 + config.speed * 0.5));
    }

    // Apply new shake
    camera.position.x += shakeX;
    camera.position.y += shakeY;
    camera.position.z += shakeZ;
    
    previousShakeOffset.current.set(shakeX, shakeY, shakeZ);

    if (ambientLightRef.current) {
      const pulse = (Math.sin(t * config.speed * 2) + 1) * 0.5;
      ambientLightRef.current.intensity = 0.2 + pulse * 0.3 * config.turbulence;
    }
  });

  // Track cursor mapped to 3D plane
  const handlePointerMove = (e: any) => {
    // Determine target z based on camera
    const vec = new THREE.Vector3(
      (e.clientX / window.innerWidth) * 2 - 1,
      -(e.clientY / window.innerHeight) * 2 + 1,
      0.5
    );
    vec.unproject(camera);
    vec.sub(camera.position).normalize();
    const distance = -camera.position.z / vec.z;
    const pos = new THREE.Vector3().copy(camera.position).add(vec.multiplyScalar(distance));
    
    // Smoothly update ref
    cursorRef.current.lerp(pos, 0.5);

    // Emit to network throttled via a ref time
    const now = clock.getElapsedTime();

    if (now - lastEmitRef.current > 0.05) {
      socket.emit('cursor_move', { x: pos.x, y: pos.y, z: pos.z });
      lastEmitRef.current = now;
    }
  };

  useEffect(() => {
    window.addEventListener('pointermove', handlePointerMove);
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, [camera]);

  return (
    <>
      <color attach="background" args={['#000000']} />
      <ambientLight ref={ambientLightRef} intensity={0.2} />
      <Particles cursorRef={cursorRef} />

      {/* Render other users */}
      {Array.from(users.values()).map(user => {
        if (user.id === myId) return null; // Don't render self as orb because it follows cursor directly
        return (
          <mesh key={user.id} position={[user.x, user.y, user.z]}>
            <sphereGeometry args={[0.1, 16, 16]} />
            <meshBasicMaterial color={user.color} transparent opacity={0.6} blending={THREE.AdditiveBlending} />
            <pointLight color={user.color} distance={4} intensity={2} />
          </mesh>
        );
      })}

      {orbitMode && <OrbitControls makeDefault />}
    </>
  );
}
