import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Create a namespaced storage helper for a specific game.
 */
export function createStorage(gameId: string) {
  const prefix = `@${gameId}/`;

  return {
    async get(key: string): Promise<string | null> {
      return AsyncStorage.getItem(prefix + key);
    },

    async set(key: string, value: string): Promise<void> {
      await AsyncStorage.setItem(prefix + key, value);
    },

    async remove(key: string): Promise<void> {
      await AsyncStorage.removeItem(prefix + key);
    },

    async getJSON<T>(key: string): Promise<T | null> {
      const raw = await AsyncStorage.getItem(prefix + key);
      if (!raw) return null;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
    },

    async setJSON(key: string, value: any): Promise<void> {
      await AsyncStorage.setItem(prefix + key, JSON.stringify(value));
    },

    // ─── Token helpers ───

    async getAccessToken(): Promise<string | null> {
      return AsyncStorage.getItem(prefix + 'access_token');
    },

    async setAccessToken(token: string): Promise<void> {
      await AsyncStorage.setItem(prefix + 'access_token', token);
    },

    async getRefreshToken(): Promise<string | null> {
      return AsyncStorage.getItem(prefix + 'refresh_token');
    },

    async setRefreshToken(token: string): Promise<void> {
      await AsyncStorage.setItem(prefix + 'refresh_token', token);
    },

    async clearTokens(): Promise<void> {
      await AsyncStorage.removeMany([
        prefix + 'access_token',
        prefix + 'refresh_token',
      ]);
    },

    async getUser<T>(): Promise<T | null> {
      const raw = await AsyncStorage.getItem(prefix + 'user');
      if (!raw) return null;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
    },

    async setUser(user: any): Promise<void> {
      await AsyncStorage.setItem(prefix + 'user', JSON.stringify(user));
    },

    async clearAll(): Promise<void> {
      const keys = await AsyncStorage.getAllKeys();
      const gameKeys = keys.filter((k) => k.startsWith(prefix));
      await AsyncStorage.removeMany(gameKeys);
    },
  };
}

export type GameStorage = ReturnType<typeof createStorage>;
