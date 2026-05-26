import React, { useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { Scene } from './components/Scene';
import { UI } from './components/UI';
import { initSocket } from './socket';
import { useUniverseStore } from './store';

export default function App() {
  const bloomIntensity = useUniverseStore(state => state.bloomIntensity);

  useEffect(() => {
    initSocket();
  }, []);

  return (
    <div className="w-full h-screen bg-black overflow-hidden relative">
      <Canvas camera={{ position: [0, 0, 15], fov: 45 }}>
        <Scene />
        <EffectComposer multisampling={4}>
          <Bloom
            luminanceThreshold={0.2}
            mipmapBlur
            intensity={bloomIntensity}
          />
        </EffectComposer>
      </Canvas>
      <UI />
    </div>
  );
}
