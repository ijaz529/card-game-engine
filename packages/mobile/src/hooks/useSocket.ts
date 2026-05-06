import { useEffect, useRef, useState, useCallback } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { Socket } from 'socket.io-client';
import { connectSocket, disconnectSocket } from '../services/socket';

type SocketNamespace = 'game' | 'matchmaking' | 'social' | 'tournament';

interface UseSocketOptions {
  /** Socket namespace to connect to */
  namespace: SocketNamespace;
  /** Auto-connect on mount */
  autoConnect?: boolean;
  /** Reconnect when app comes to foreground */
  reconnectOnForeground?: boolean;
}

interface UseSocketReturn {
  socket: Socket | null;
  connected: boolean;
  connect: () => void;
  disconnect: () => void;
}

export function useSocket(options: UseSocketOptions): UseSocketReturn {
  const { namespace, autoConnect = true, reconnectOnForeground = true } = options;
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  const connect = useCallback(() => {
    try {
      const socket = connectSocket(namespace);
      socketRef.current = socket;

      socket.on('connect', () => setConnected(true));
      socket.on('disconnect', () => setConnected(false));
      socket.on('connect_error', () => setConnected(false));
    } catch (e) {
      console.warn(`[useSocket] Failed to connect ${namespace}:`, e);
    }
  }, [namespace]);

  const disconnect = useCallback(() => {
    disconnectSocket(namespace);
    socketRef.current = null;
    setConnected(false);
  }, [namespace]);

  // Auto-connect on mount
  useEffect(() => {
    if (autoConnect) connect();
    return () => disconnect();
  }, [autoConnect, connect, disconnect]);

  // Reconnect on app foreground
  useEffect(() => {
    if (!reconnectOnForeground) return;

    const handleAppState = (nextState: AppStateStatus) => {
      if (nextState === 'active' && !socketRef.current?.connected) {
        connect();
      }
    };

    const subscription = AppState.addEventListener('change', handleAppState);
    return () => subscription.remove();
  }, [reconnectOnForeground, connect]);

  return {
    socket: socketRef.current,
    connected,
    connect,
    disconnect,
  };
}
