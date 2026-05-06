import React, { createContext, useContext } from 'react';
import { ThemeConfig } from '@card-game/core';

// ─── Spacing & Layout Constants ───

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const BorderRadius = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  round: 999,
} as const;

export const FontSize = {
  xs: 10,
  sm: 12,
  md: 14,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

// ─── Theme Object ───

export interface AppTheme {
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    surface: string;
    cardBackground: string;
    text: string;
    textSecondary: string;
    textInverse: string;
    border: string;
    success: string;
    error: string;
    warning: string;
    info: string;
  };
  spacing: typeof Spacing;
  borderRadius: typeof BorderRadius;
  fontSize: typeof FontSize;
  fonts: {
    heading: string;
    body: string;
    mono: string;
  };
}

/**
 * Build an AppTheme from a ThemeConfig.
 */
export function buildTheme(config: ThemeConfig): AppTheme {
  return {
    colors: {
      primary: config.primary,
      secondary: config.secondary,
      accent: config.accent,
      background: config.background,
      surface: config.surface,
      cardBackground: config.cardBackground,
      text: config.text?.primary || '#FFFFFF',
      textSecondary: config.text?.secondary || '#A0A0A0',
      textInverse: config.text?.inverse || '#000000',
      border: '#333333',
      success: config.status?.success || '#4CAF50',
      error: config.status?.error || '#F44336',
      warning: config.status?.warning || '#FF9800',
      info: config.status?.info || '#2196F3',
    },
    spacing: Spacing,
    borderRadius: BorderRadius,
    fontSize: FontSize,
    fonts: {
      heading: config.fonts?.heading || 'System',
      body: config.fonts?.body || 'System',
      mono: config.fonts?.mono || 'Courier',
    },
  };
}

// ─── Context ───

const ThemeContext = createContext<AppTheme | null>(null);

export function useTheme(): AppTheme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme must be used within a ThemeProvider');
  return theme;
}

interface ThemeProviderProps {
  config: ThemeConfig;
  children: React.ReactNode;
}

export function ThemeProvider({ config, children }: ThemeProviderProps) {
  const theme = buildTheme(config);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}
