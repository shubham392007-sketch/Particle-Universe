import { io, Socket } from 'socket.io-client';
import { useUniverseStore } from './store';

// Assuming server runs on the same origin
const SOCKET_URL = window.location.origin;

export const socket: Socket = io(SOCKET_URL, {
  autoConnect: false,
});

export function initSocket() {
  socket.connect();

  socket.on('init', (data) => {
    useUniverseStore.getState().init(data.config, data.users, data.id);
  });

  socket.on('user_joined', (user) => {
    useUniverseStore.getState().addUser(user);
  });

  socket.on('user_left', (id) => {
    useUniverseStore.getState().removeUser(id);
  });

  socket.on('cursor_moved', (user) => {
    useUniverseStore.getState().updateUserCursor(user.id, user.x, user.y, user.z);
  });

  socket.on('universe_loading', (data) => {
    useUniverseStore.setState({ isMutating: true, mutatePrompt: data.prompt });
  });

  socket.on('universe_mutated', (config) => {
    useUniverseStore.getState().setConfig(config);
    useUniverseStore.setState({ isMutating: false });
  });

  socket.on('universe_error', (err) => {
    useUniverseStore.setState({ isMutating: false });
    console.error(err);
  });
}
