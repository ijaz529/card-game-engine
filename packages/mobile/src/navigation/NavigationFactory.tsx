import React from 'react';
import { GameConfig, MobileModuleRegistration, MobileTabRegistration, MobileScreenRegistration } from '@card-game/core';

/**
 * Build the navigation configuration from enabled modules.
 * Returns structured data that the app shell uses to create navigators.
 */
export interface NavigationConfig {
  /** Auth stack screens */
  authScreens: MobileScreenRegistration[];
  /** Main tab definitions (sorted by order) */
  mainTabs: MobileTabRegistration[];
  /** Game flow stack screens */
  gameScreens: MobileScreenRegistration[];
  /** Modal screens (presented modally) */
  modalScreens: MobileScreenRegistration[];
  /** All additional stacks */
  stacks: { name: string; screens: MobileScreenRegistration[] }[];
  /** Context providers to wrap the app */
  providers: any[];
}

/**
 * Merge module registrations into a unified navigation config.
 */
export function buildNavigationConfig(
  modules: MobileModuleRegistration[],
  config: GameConfig,
): NavigationConfig {
  const result: NavigationConfig = {
    authScreens: [],
    mainTabs: [],
    gameScreens: [],
    modalScreens: [],
    stacks: [],
    providers: [],
  };

  for (const mod of modules) {
    // Collect tabs
    if (mod.tabs) {
      result.mainTabs.push(...mod.tabs);
    }

    // Collect screens into appropriate buckets
    if (mod.screens) {
      for (const screen of mod.screens) {
        const opts = screen.options as any;
        if (opts?.stack === 'auth') {
          result.authScreens.push(screen);
        } else if (opts?.stack === 'game') {
          result.gameScreens.push(screen);
        } else if (opts?.presentation === 'modal') {
          result.modalScreens.push(screen);
        }
      }
    }

    // Collect stacks
    if (mod.stacks) {
      result.stacks.push(...mod.stacks);
    }

    // Collect providers
    if (mod.providers) {
      result.providers.push(...mod.providers);
    }
  }

  // Sort tabs by order
  result.mainTabs.sort((a, b) => a.order - b.order);

  return result;
}

/**
 * Wrap children with all module providers.
 */
export function ModuleProviders({
  providers,
  children,
}: {
  providers: any[];
  children: React.ReactNode;
}) {
  return providers.reduceRight(
    (acc, Provider) => <Provider>{acc}</Provider>,
    children,
  ) as React.ReactElement;
}
