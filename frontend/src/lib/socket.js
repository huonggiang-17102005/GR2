import { io } from 'socket.io-client';

let socket = null;

export function getSocket() {
  if (!socket) {
    const serverUrl = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '') || window.location.origin;
    socket = io(serverUrl, {
      transports: ['polling', 'websocket'],
      autoConnect: true,
      reconnection: true,
    });
  }
  return socket;
}
