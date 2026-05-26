import { create } from 'zustand';
import { UniverseConfig, User } from './types';

interface UniverseState {
  myId: string | null;
  config: UniverseConfig;
  users: Map<string, User>;
  isMutating: boolean;
  mutatePrompt: string;
  orbitMode: boolean;
  bloomIntensity: number;
  setOrbitMode: (mode: boolean) => void;
  setBloomIntensity: (intensity: number) => void;
  init: (config: UniverseConfig, users: User[], myId: string) => void;
  setConfig: (config: UniverseConfig) => void;
  addUser: (user: User) => void;
  removeUser: (id: string) => void;
  updateUserCursor: (id: string, x: number, y: number, z: number) => void;
}

export const useUniverseStore = create<UniverseState>((set) => ({
  myId: null,
  config: {
    color1: '#00f2fe',
    color2: '#4facfe',
    speed: 1.0,
    turbulence: 1.0,
    pointSize: 1.0,
    eventName: 'Cosmic Awakening',
  },
  users: new Map(),
  isMutating: false,
  mutatePrompt: '',
  orbitMode: false,
  bloomIntensity: 1.5,
  setOrbitMode: (orbitMode) => set({ orbitMode }),
  setBloomIntensity: (bloomIntensity) => set({ bloomIntensity }),

  init: (config, usersArray, myId) => {
    const usersMap = new Map();
    usersArray.forEach(u => usersMap.set(u.id, u));
    set({ config, users: usersMap, myId });
  },

  setConfig: (config) => set({ config }),

  addUser: (user) => 
    set((state) => {
      const newUsers = new Map(state.users);
      newUsers.set(user.id, user);
      return { users: newUsers };
    }),

  removeUser: (id) =>
    set((state) => {
      const newUsers = new Map(state.users);
      newUsers.delete(id);
      return { users: newUsers };
    }),

  updateUserCursor: (id, x, y, z) => 
    set((state) => {
      const newUsers = new Map(state.users);
      const user = newUsers.get(id);
      if (user) {
        newUsers.set(id, { ...user, x, y, z });
      }
      return { users: newUsers };
    }),
}));
