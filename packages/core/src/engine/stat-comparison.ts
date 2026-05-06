import { Card, StatDefinition } from '../types/card';

export type ComparisonResult = {
  winnerId: string | null;
  isClash: boolean;
  values: { playerId: string; value: number }[];
};

/**
 * Parse a height string like "6'5\"" to total inches.
 */
export function heightToInches(height: string): number {
  const match = height.match(/(\d+)'(\d+)/);
  if (!match) return 0;
  return parseInt(match[1]) * 12 + parseInt(match[2]);
}

/**
 * Resolve a stat value from a card, handling special types like height.
 */
export function resolveStatValue(
  card: Card,
  statDef: StatDefinition,
): number {
  const raw = card.stats[statDef.key];
  if (raw === undefined || raw === null) return 0;

  if (statDef.valueType === 'height' && typeof raw === 'string') {
    return heightToInches(raw);
  }

  if (typeof raw === 'string') {
    // Handle strings like "183*" (cricket high scores)
    const cleaned = raw.replace(/[^0-9.-]/g, '');
    return parseFloat(cleaned) || 0;
  }

  return typeof raw === 'number' ? raw : 0;
}

/**
 * Compare a stat across 2 players.
 * Returns the winner's player ID, or null if clash (tie).
 */
export function compareStat2P(
  card1: Card,
  card2: Card,
  player1Id: string,
  player2Id: string,
  statDef: StatDefinition,
): ComparisonResult {
  const val1 = resolveStatValue(card1, statDef);
  const val2 = resolveStatValue(card2, statDef);

  const values = [
    { playerId: player1Id, value: val1 },
    { playerId: player2Id, value: val2 },
  ];

  if (val1 === val2) {
    return { winnerId: null, isClash: true, values };
  }

  const higherWins = statDef.direction === 'higher';
  const winnerId = higherWins
    ? val1 > val2 ? player1Id : player2Id
    : val1 < val2 ? player1Id : player2Id;

  return { winnerId, isClash: false, values };
}

/**
 * Compare a stat across multiple players (2-4 players).
 * Returns the single winner or null if any top values clash.
 */
export function compareStatMulti(
  players: { playerId: string; card: Card }[],
  statDef: StatDefinition,
): ComparisonResult {
  const values = players.map((p) => ({
    playerId: p.playerId,
    value: resolveStatValue(p.card, statDef),
  }));

  const higherWins = statDef.direction === 'higher';

  // Find the best value
  const bestValue = values.reduce(
    (best, v) =>
      higherWins ? Math.max(best, v.value) : Math.min(best, v.value),
    higherWins ? -Infinity : Infinity,
  );

  // Find all players with the best value
  const winners = values.filter((v) => v.value === bestValue);

  if (winners.length > 1) {
    return { winnerId: null, isClash: true, values };
  }

  return { winnerId: winners[0].playerId, isClash: false, values };
}

/**
 * Find a stat definition by key from the config stats array.
 */
export function findStatDef(
  stats: StatDefinition[],
  statKey: string,
): StatDefinition | undefined {
  return stats.find((s) => s.key === statKey);
}

/**
 * Get all callable stat definitions.
 */
export function getCallableStats(stats: StatDefinition[]): StatDefinition[] {
  return stats.filter((s) => s.callable !== false);
}

/**
 * Get callable stats for a specific category (filtered by group).
 */
export function getCallableStatsForCategory(
  stats: StatDefinition[],
  categoryKey: string,
  categories: { key: string; statGroups?: string[] }[],
): StatDefinition[] {
  const category = categories.find((c) => c.key === categoryKey);
  if (!category?.statGroups) return getCallableStats(stats);

  return getCallableStats(stats).filter(
    (s) => !s.group || category.statGroups!.includes(s.group),
  );
}
