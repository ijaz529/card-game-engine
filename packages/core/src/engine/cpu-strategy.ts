import { Card, StatDefinition } from '../types/card';
import { CpuDifficulty } from '../types/match';
import { resolveStatValue, getCallableStats, getCallableStatsForCategory } from './stat-comparison';

export interface CpuDecision {
  /** The stat chosen by the CPU */
  statKey: string;
  /** The strategy used to pick it */
  strategy: 'optimal' | 'worst' | 'random';
}

/**
 * Find the optimal stat to call — the stat where the CPU's card is most likely to win.
 * For multi-player, considers winning against ALL opponents.
 */
function findOptimalStat(
  cpuCard: Card,
  opponentCards: Card[],
  callableStats: StatDefinition[],
): string {
  let bestStat = callableStats[0].key;
  let bestScore = -Infinity;

  for (const stat of callableStats) {
    const cpuValue = resolveStatValue(cpuCard, stat);
    let score = 0;

    for (const oppCard of opponentCards) {
      const oppValue = resolveStatValue(oppCard, stat);
      const diff = stat.direction === 'higher'
        ? cpuValue - oppValue
        : oppValue - cpuValue;
      score += diff;
    }

    if (score > bestScore) {
      bestScore = score;
      bestStat = stat.key;
    }
  }

  return bestStat;
}

/**
 * Find the worst stat to call — the stat where the CPU is most likely to lose.
 * Used for easy difficulty to make the CPU beatable.
 */
function findWorstStat(
  cpuCard: Card,
  opponentCards: Card[],
  callableStats: StatDefinition[],
): string {
  let worstStat = callableStats[0].key;
  let worstScore = Infinity;

  for (const stat of callableStats) {
    const cpuValue = resolveStatValue(cpuCard, stat);
    let score = 0;

    for (const oppCard of opponentCards) {
      const oppValue = resolveStatValue(oppCard, stat);
      const diff = stat.direction === 'higher'
        ? cpuValue - oppValue
        : oppValue - cpuValue;
      score += diff;
    }

    if (score < worstScore) {
      worstScore = score;
      worstStat = stat.key;
    }
  }

  return worstStat;
}

/**
 * Pick a random callable stat.
 */
function pickRandomStat(callableStats: StatDefinition[]): string {
  const index = Math.floor(Math.random() * callableStats.length);
  return callableStats[index].key;
}

/**
 * CPU decides which stat to call based on difficulty weights.
 */
export function cpuSelectStat(
  cpuCard: Card,
  opponentCards: Card[],
  difficulty: CpuDifficulty,
  allStats: StatDefinition[],
  categoryKey?: string,
  categories?: { key: string; statGroups?: string[] }[],
): CpuDecision {
  // Get callable stats, optionally filtered by category
  const callableStats = categoryKey && categories
    ? getCallableStatsForCategory(allStats, categoryKey, categories)
    : getCallableStats(allStats);

  if (callableStats.length === 0) {
    throw new Error('No callable stats available');
  }

  if (callableStats.length === 1) {
    return { statKey: callableStats[0].key, strategy: 'random' };
  }

  // Roll the dice based on difficulty weights
  const roll = Math.random();

  if (roll < difficulty.optimalWeight) {
    return {
      statKey: findOptimalStat(cpuCard, opponentCards, callableStats),
      strategy: 'optimal',
    };
  }

  if (roll < difficulty.optimalWeight + difficulty.worstWeight) {
    return {
      statKey: findWorstStat(cpuCard, opponentCards, callableStats),
      strategy: 'worst',
    };
  }

  return {
    statKey: pickRandomStat(callableStats),
    strategy: 'random',
  };
}
