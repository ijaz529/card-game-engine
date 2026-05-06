import { GameConfig, FeatureFlags } from './game-config';

// ─── Module Registration (Mobile) ───

export interface MobileScreenRegistration {
  /** Screen name (used in navigation) */
  name: string;
  /** Screen component (React component) */
  component: any;
  /** Navigation options */
  options?: Record<string, any>;
}

export interface MobileTabRegistration {
  /** Tab name */
  name: string;
  /** Tab label */
  label: string;
  /** Tab icon name */
  icon: string;
  /** Tab screen component */
  component: any;
  /** Tab order (lower = further left) */
  order: number;
}

export interface MobileModuleRegistration {
  /** Module identifier */
  moduleId: string;
  /** Screens to add to navigation stacks */
  screens?: MobileScreenRegistration[];
  /** Tabs to add to bottom navigation */
  tabs?: MobileTabRegistration[];
  /** Context providers to wrap the app */
  providers?: any[];
  /** Stack configurations */
  stacks?: {
    name: string;
    screens: MobileScreenRegistration[];
  }[];
}

// ─── Module Registration (Server) ───

export interface ServerModuleRegistration {
  /** Module identifier */
  moduleId: string;
  /** NestJS dynamic module */
  module: any;
}

// ─── Module Registration (Backoffice) ───

export interface BackofficeModuleRegistration {
  /** Module identifier */
  moduleId: string;
  /** Admin pages */
  pages?: {
    path: string;
    label: string;
    icon: string;
    component: any;
  }[];
  /** Navigation items */
  navItems?: {
    label: string;
    icon: string;
    path: string;
    order: number;
  }[];
}

// ─── Feature-to-Module Mapping ───

export const FEATURE_MODULE_MAP: Record<keyof FeatureFlags, string> = {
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
  multiPlayer: 'multiplayer',
  leaderboards: 'leaderboards',
};

/**
 * Get the list of enabled module IDs from a GameConfig.
 */
export function getEnabledModuleIds(config: GameConfig): string[] {
  const enabled: string[] = ['auth']; // Auth is always enabled

  for (const [feature, isEnabled] of Object.entries(config.features)) {
    if (isEnabled) {
      const moduleId = FEATURE_MODULE_MAP[feature as keyof FeatureFlags];
      if (moduleId) enabled.push(moduleId);
    }
  }

  return [...new Set(enabled)];
}

/**
 * Filter module registrations to only include enabled modules.
 */
export function filterEnabledModules<T extends { moduleId: string }>(
  allModules: T[],
  config: GameConfig,
): T[] {
  const enabled = new Set(getEnabledModuleIds(config));
  return allModules.filter((m) => enabled.has(m.moduleId));
}
