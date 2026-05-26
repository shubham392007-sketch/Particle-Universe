import React, { useState, useEffect } from 'react';
import { useUniverseStore } from '../store';
import { socket } from '../socket';
import { Brain, Sparkles, Users, RotateCcw, Camera } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export function UI() {
  const [prompt, setPrompt] = useState('');
  const config = useUniverseStore(state => state.config);
  const users = useUniverseStore(state => state.users);
  const isMutating = useUniverseStore(state => state.isMutating);
  const mutatePrompt = useUniverseStore(state => state.mutatePrompt);
  const orbitMode = useUniverseStore(state => state.orbitMode);
  const setOrbitMode = useUniverseStore(state => state.setOrbitMode);
  const bloomIntensity = useUniverseStore(state => state.bloomIntensity);
  const setBloomIntensity = useUniverseStore(state => state.setBloomIntensity);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;

      if (e.code === 'Space') {
        e.preventDefault();
        const currentSpeed = useUniverseStore.getState().config.speed;
        const newSpeed = currentSpeed > 0 ? 0.0 : 1.0;
        socket.emit('update_config', { speed: newSpeed });
      } else if (e.code === 'KeyR') {
        const randomHex = () => '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0');
        socket.emit('update_config', { color1: randomHex(), color2: randomHex() });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isMutating) return;
    
    socket.emit('submit_prompt', prompt.trim());
    setPrompt('');
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between p-8">
      
      {/* Top Header */}
      <header className="flex justify-between items-start">
        <div className="flex flex-col gap-1">
          <h1 className="text-white/90 text-2xl font-sans tracking-[0.2em] uppercase font-light">
            Particle <span className="font-bold">Universe</span>
          </h1>
          <div className="flex items-center gap-2 text-white/50 text-xs font-mono tracking-widest">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
            LIVE UNIVERSE
          </div>
        </div>

          <div className="flex items-center gap-6 pointer-events-auto">
            
            <div className="flex flex-col gap-2 items-end mr-4">
              <label className="text-white/40 text-[10px] font-mono tracking-widest flex items-center gap-2">
                BLOOM INTENSITY
                <input 
                  type="range" min="0" max="5" step="0.1"
                  value={bloomIntensity}
                  onChange={(e) => setBloomIntensity(parseFloat(e.target.value))}
                  className="w-24 accent-white/80"
                />
              </label>
            </div>

            <button 
              onClick={() => setOrbitMode(!orbitMode)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-mono transition-colors ${orbitMode ? 'bg-white/20 border-white/40 text-white' : 'bg-transparent border-white/10 text-white/40 hover:text-white/80'}`}
              title="Toggle Camera Orbit"
            >
              <Camera className="w-3.5 h-3.5" />
              ORBIT
            </button>

            <button 
              onClick={() => socket.emit('reset_universe')}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-white/10 text-white/40 hover:text-white/80 transition-colors text-xs font-mono"
              title="Reset Universe"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              RESET
            </button>

            <div className="flex flex-col items-end pl-4 border-l border-white/10">
              <div className="text-white/80 font-mono text-sm">{config.eventName}</div>
              <div className="flex items-center gap-2 text-white/40 text-xs">
                <span className="w-3 h-3 rounded-full" style={{ background: config.color1 }}></span>
                <span className="w-3 h-3 rounded-full" style={{ background: config.color2 }}></span>
                ENERGY CORE
              </div>
            </div>
            
            <div className="flex items-center gap-2 bg-white/5 border border-white/10 px-4 py-2 rounded-full backdrop-blur-md">
              <Users className="w-4 h-4 text-white/60" />
              <span className="text-white/90 font-mono text-sm">{users.size}</span>
            </div>
          </div>
      </header>

      {/* Center Cinematic Notifications */}
      <div className="flex-1 flex items-center justify-center pointer-events-none">
        <AnimatePresence>
          {isMutating && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 1.1, filter: 'blur(10px)' }}
              transition={{ duration: 0.5 }}
              className="flex flex-col items-center gap-4"
            >
              <div className="relative">
                <Brain className="w-12 h-12 text-white/80 animate-pulse" />
                <div className="absolute inset-0 rounded-full border border-white/20 animate-ping"></div>
              </div>
              <div className="text-center">
                <div className="text-white/50 text-xs font-mono tracking-[0.3em] uppercase mb-2">
                  Mutation Imminent
                </div>
                <div className="text-white font-sans text-xl tracking-wide max-w-lg text-balance drop-shadow-[0_0_15px_rgba(255,255,255,0.5)]">
                  "{mutatePrompt}"
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Command Input */}
      <div className="w-full max-w-xl mx-auto">
        <form 
          onSubmit={handleSubmit}
          className="relative flex items-center gap-4 bg-black/20 backdrop-blur-xl border border-white/10 p-2 pl-6 rounded-full pointer-events-auto transition-all duration-500 focus-within:border-white/30 focus-within:bg-black/40 shadow-[0_0_30px_rgba(0,0,0,0.5)]"
        >
          <Sparkles className="w-5 h-5 text-white/40" />
          <input 
            type="text" 
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            disabled={isMutating}
            placeholder={isMutating ? "Universe is mutating..." : "Transform the universe..."}
            className="flex-1 bg-transparent border-none outline-none text-white/90 font-sans tracking-wide placeholder:text-white/30 disabled:opacity-50"
          />
          <button 
            type="submit"
            disabled={!prompt.trim() || isMutating}
            className="bg-white/10 hover:bg-white/20 disabled:bg-white/5 disabled:text-white/20 text-white px-6 py-2 rounded-full font-mono text-xs tracking-wider transition-colors"
          >
            EXECUTE
          </button>
        </form>
        <div className="mt-4 text-center text-white/30 text-xs font-mono tracking-widest">
          SYSTEM: OMEGA // BUILD: 0.0.1 // GEMINI AI ACTIVE
        </div>
      </div>
      
    </div>
  );
}
