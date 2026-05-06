import { useState, useCallback, useEffect, useRef } from 'react';
import { AuthUser } from '@card-game/core';
import {
  createStorage,
  initApi,
  getApi,
  initSockets,
  GameStorage,
} from '@card-game/mobile';
import { AuthResponse, TokenPair } from '../../types';

interface UseAuthOptions {
  gameId: string;
  apiBaseUrl: string;
}

interface UseAuthReturn {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signUp: (email: string, username: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithApple: (identityToken: string) => Promise<void>;
  signInWithGoogle: (idToken: string) => Promise<void>;
  guestSignIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

export function useAuth({ gameId, apiBaseUrl }: UseAuthOptions): UseAuthReturn {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const storageRef = useRef<GameStorage>(createStorage(gameId));

  const storage = storageRef.current;

  const setupClients = useCallback(
    (tokens: TokenPair) => {
      initApi({
        baseUrl: apiBaseUrl,
        getToken: () => storage.getAccessToken(),
        refreshToken: async () => {
          const rt = await storage.getRefreshToken();
          if (!rt) return null;
          try {
            const api = getApi();
            const { data } = await api.post<TokenPair>('/auth/refresh', {
              refreshToken: rt,
            });
            await storage.setAccessToken(data.accessToken);
            await storage.setRefreshToken(data.refreshToken);
            return data.accessToken;
          } catch {
            return null;
          }
        },
        onAuthFailure: () => {
          setUser(null);
          storage.clearTokens();
          storage.clearAll();
        },
      });

      initSockets({
        baseUrl: apiBaseUrl,
        getToken: () => storage.getAccessToken(),
      });
    },
    [apiBaseUrl, storage],
  );

  const handleAuthResponse = useCallback(
    async (response: AuthResponse) => {
      await storage.setAccessToken(response.tokens.accessToken);
      await storage.setRefreshToken(response.tokens.refreshToken);
      await storage.setUser(response.user);
      setupClients(response.tokens);
      setUser(response.user);
    },
    [storage, setupClients],
  );

  // Restore session on mount
  useEffect(() => {
    (async () => {
      try {
        const savedUser = await storage.getUser<AuthUser>();
        const accessToken = await storage.getAccessToken();

        if (savedUser && accessToken) {
          setupClients({ accessToken, refreshToken: '' });
          setUser(savedUser);

          // Refresh user profile in the background
          try {
            const api = getApi();
            const { data } = await api.get<AuthUser>('/auth/me');
            setUser(data);
            await storage.setUser(data);
          } catch {
            // Token might be expired; the interceptor will handle refresh
          }
        }
      } finally {
        setIsLoading(false);
      }
    })();
  }, [storage, setupClients]);

  const signUp = useCallback(
    async (email: string, username: string, password: string) => {
      setupClients({ accessToken: '', refreshToken: '' });
      const api = getApi();
      const { data } = await api.post<AuthResponse>('/auth/register', {
        email,
        username,
        password,
      });
      await handleAuthResponse(data);
    },
    [setupClients, handleAuthResponse],
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      setupClients({ accessToken: '', refreshToken: '' });
      const api = getApi();
      const { data } = await api.post<AuthResponse>('/auth/login', {
        email,
        password,
      });
      await handleAuthResponse(data);
    },
    [setupClients, handleAuthResponse],
  );

  const signInWithApple = useCallback(
    async (identityToken: string) => {
      setupClients({ accessToken: '', refreshToken: '' });
      const api = getApi();
      const { data } = await api.post<AuthResponse>('/auth/apple', {
        identityToken,
      });
      await handleAuthResponse(data);
    },
    [setupClients, handleAuthResponse],
  );

  const signInWithGoogle = useCallback(
    async (idToken: string) => {
      setupClients({ accessToken: '', refreshToken: '' });
      const api = getApi();
      const { data } = await api.post<AuthResponse>('/auth/google', {
        idToken,
      });
      await handleAuthResponse(data);
    },
    [setupClients, handleAuthResponse],
  );

  const guestSignIn = useCallback(async () => {
    setupClients({ accessToken: '', refreshToken: '' });
    const api = getApi();
    const { data } = await api.post<AuthResponse>('/auth/guest');
    await handleAuthResponse(data);
  }, [setupClients, handleAuthResponse]);

  const signOut = useCallback(async () => {
    try {
      const api = getApi();
      await api.post('/auth/signout');
    } catch {
      // Proceed with local sign-out even if server call fails
    }
    await storage.clearTokens();
    await storage.clearAll();
    setUser(null);
  }, [storage]);

  const refreshUser = useCallback(async () => {
    try {
      const api = getApi();
      const { data } = await api.get<AuthUser>('/auth/me');
      setUser(data);
      await storage.setUser(data);
    } catch {
      // Silent failure — user stays as-is
    }
  }, [storage]);

  return {
    user,
    isLoading,
    isAuthenticated: user !== null,
    signUp,
    signIn,
    signInWithApple,
    signInWithGoogle,
    guestSignIn,
    signOut,
    refreshUser,
  };
}
