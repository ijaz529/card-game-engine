import { ProgressionConfig } from '../config/game-config';

export interface XpCalculationInput {
  /** Did the player win? */
  isWin: boolean;
  /** Is this a draw? */
  isDraw: boolean;
  /** Current win streak (before this match) */
  currentStreak: number;
  /** Whether the win was dominant (e.g., won all rounds) */
  isDominant: boolean;
  /** Whether the win was quick (under a time threshold) */
  isQuick: boolean;
  /** Opponent's division (for trophy calculation) */
  opponentDivision?: number;
  /** Player's division */
  playerDivision?: number;
}

export interface XpCalculationResult {
  /** Base XP earned */
  baseXp: number;
  /** Bonus XP breakdown */
  bonuses: Record<string, number>;
  /** Total XP */
  totalXp: number;
  /** Trophies earned */
  trophies: number;
}

/**
 * Calculate XP and trophies earned from a match.
 */
export function calculateMatchXp(
  input: XpCalculationInput,
  config: ProgressionConfig,
): XpCalculationResult {
  const bonuses: Record<string, number> = {};

  // Base XP
  let baseXp: number;
  if (input.isWin) {
    baseXp = 100;
  } else if (input.isDraw) {
    baseXp = 50;
  } else {
    baseXp = 25;
  }

  // Win streak bonus
  if (input.isWin && input.currentStreak >= 3 && config.xpBonuses?.winStreak) {
    bonuses.winStreak = config.xpBonuses.winStreak;
  }

  // Dominant win bonus
  if (input.isWin && input.isDominant && config.xpBonuses?.dominantWin) {
    bonuses.dominantWin = config.xpBonuses.dominantWin;
  }

  // Quick win bonus
  if (input.isWin && input.isQuick && config.xpBonuses?.quickWin) {
    bonuses.quickWin = config.xpBonuses.quickWin;
  }

  const totalBonusXp = Object.values(bonuses).reduce((a, b) => a + b, 0);
  const totalXp = baseXp + totalBonusXp;

  // Trophy calculation
  let trophies = 0;
  if (config.trophyWeights) {
    if (input.isWin) {
      trophies = config.trophyWeights.win;
      // Division bonus: more trophies for beating higher-division opponents
      if (
        input.opponentDivision !== undefined &&
        input.playerDivision !== undefined &&
        input.opponentDivision < input.playerDivision
      ) {
        trophies += config.trophyWeights.divisionBonus;
      }
    } else if (!input.isDraw) {
      trophies = config.trophyWeights.loss;
    }
  }

  return { baseXp, bonuses, totalXp, trophies };
}

/**
 * Calculate level from total XP.
 */
export function calculateLevel(totalXp: number, xpPerLevel: number): number {
  return Math.floor(Math.sqrt(totalXp / xpPerLevel)) + 1;
}

/**
 * Calculate XP required for a specific level.
 */
export function xpRequiredForLevel(level: number, xpPerLevel: number): number {
  return Math.pow(level - 1, 2) * xpPerLevel;
}

/**
 * Calculate XP progress toward next level (0-1).
 */
export function xpProgress(totalXp: number, xpPerLevel: number): number {
  const currentLevel = calculateLevel(totalXp, xpPerLevel);
  const currentLevelXp = xpRequiredForLevel(currentLevel, xpPerLevel);
  const nextLevelXp = xpRequiredForLevel(currentLevel + 1, xpPerLevel);
  const range = nextLevelXp - currentLevelXp;
  if (range === 0) return 0;
  return (totalXp - currentLevelXp) / range;
}
