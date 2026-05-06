import React, { createContext, useContext } from 'react';
import { GameConfig } from '@card-game/core';

const GameConfigContext = createContext<GameConfig | null>(null);

/**
 * Access the game config from any component.
 */
export function useGameConfig(): GameConfig {
  const config = useContext(GameConfigContext);
  if (!config) throw new Error('useGameConfig must be used within a GameConfigProvider');
  return config;
}

interface GameConfigProviderProps {
  config: GameConfig;
  children: React.ReactNode;
}

/**
 * Provides the game config to all components in the tree.
 */
export function GameConfigProvider({ config, children }: GameConfigProviderProps) {
  return (
    <GameConfigContext.Provider value={config}>
      {children}
    </GameConfigContext.Provider>
  );
}
