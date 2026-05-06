import { io, Socket } from 'socket.io-client';

let gameSocket: Socket | null = null;
let matchmakingSocket: Socket | null = null;
let socialSocket: Socket | null = null;
let tournamentSocket: Socket | null = null;

interface SocketOptions {
  baseUrl: string;
  getToken: () => Promise<string | null>;
}

/**
 * Create a socket.io connection to a namespace.
 */
function createSocket(namespace: string, options: SocketOptions): Socket {
  const socket = io(`${options.baseUrl}/${namespace}`, {
    transports: ['websocket'],
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    auth: async (cb: Function) => {
      const token = await options.getToken();
      cb({ token });
    },
  });

  return socket;
}

/**
 * Initialize all socket namespaces.
 */
export function initSockets(options: SocketOptions): void {
  gameSocket = createSocket('game', options);
  matchmakingSocket = createSocket('matchmaking', options);
  socialSocket = createSocket('social', options);
  tournamentSocket = createSocket('tournament', options);
}

/**
 * Connect a specific namespace.
 */
export function connectSocket(namespace: 'game' | 'matchmaking' | 'social' | 'tournament'): Socket {
  const socket = getSocket(namespace);
  if (!socket.connected) socket.connect();
  return socket;
}

/**
 * Disconnect a specific namespace.
 */
export function disconnectSocket(namespace: 'game' | 'matchmaking' | 'social' | 'tournament'): void {
  const socket = getSocket(namespace);
  if (socket.connected) socket.disconnect();
}

/**
 * Disconnect all sockets.
 */
export function disconnectAllSockets(): void {
  [gameSocket, matchmakingSocket, socialSocket, tournamentSocket].forEach((s) => {
    if (s?.connected) s.disconnect();
  });
}

/**
 * Get a socket by namespace.
 */
export function getSocket(namespace: 'game' | 'matchmaking' | 'social' | 'tournament'): Socket {
  const map: Record<string, Socket | null> = {
    game: gameSocket,
    matchmaking: matchmakingSocket,
    social: socialSocket,
    tournament: tournamentSocket,
  };
  const socket = map[namespace];
  if (!socket) throw new Error(`Socket "${namespace}" not initialized. Call initSockets() first.`);
  return socket;
}
