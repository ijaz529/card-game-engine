import { DynamicModule, Type } from '@nestjs/common';
import { GameConfig } from '@card-game/core';

/**
 * Interface that all server feature modules must implement.
 */
export interface FeatureModule {
  /**
   * Create the NestJS module with game config injected.
   */
  forRoot(config: GameConfig): DynamicModule;
}

/**
 * Registry of feature module constructors.
 * Each module registers itself here.
 */
const MODULE_REGISTRY = new Map<string, Type<any> & { forRoot: (config: GameConfig) => DynamicModule }>();

/**
 * Register a feature module.
 */
export function registerServerModule(
  moduleId: string,
  moduleClass: Type<any> & { forRoot: (config: GameConfig) => DynamicModule },
): void {
  MODULE_REGISTRY.set(moduleId, moduleClass);
}

/**
 * Get all enabled NestJS modules based on the game config.
 * Returns an array of DynamicModule instances ready to be imported.
 */
export function getEnabledServerModules(config: GameConfig): DynamicModule[] {
  const modules: DynamicModule[] = [];

  // Auth is always enabled
  const authModule = MODULE_REGISTRY.get('auth');
  if (authModule) modules.push(authModule.forRoot(config));

  // Feature flag to module ID mapping
  const featureModuleMap: Record<string, string> = {
    arcade: 'arcade',
    collection: 'collection',
    ultimateTeam: 'ultimate-team',
    marketplace: 'marketplace',
    packs: 'packs',
    tournaments: 'tournaments',
    progression: 'progression',
    achievements: 'achievements',
    dailyRewards: 'daily-rewards',
    wagers: 'wagers',
    social: 'social',
    iap: 'iap',
    notifications: 'notifications',
    fantasy: 'fantasy',
    leaderboards: 'leaderboards',
  };

  for (const [feature, moduleId] of Object.entries(featureModuleMap)) {
    const isEnabled = (config.features as any)[feature];
    if (isEnabled) {
      const mod = MODULE_REGISTRY.get(moduleId);
      if (mod) modules.push(mod.forRoot(config));
    }
  }

  // Matchmaking and multiplayer are enabled if arcade is enabled (they support arcade)
  if (config.features.arcade) {
    const matchmaking = MODULE_REGISTRY.get('matchmaking');
    if (matchmaking) modules.push(matchmaking.forRoot(config));
    const multiplayer = MODULE_REGISTRY.get('multiplayer');
    if (multiplayer) modules.push(multiplayer.forRoot(config));
  }

  return modules;
}

/**
 * Config injection token — modules inject this to access GameConfig.
 */
export const GAME_CONFIG = 'GAME_CONFIG';
