import { Card } from '../types/card';
import { SquadConfig } from '../config/game-config';

/**
 * Calculate squad/deck rating as the average star rating of all cards.
 */
export function calculateSquadRating(cards: Card[]): number {
  if (cards.length === 0) return 0;
  const total = cards.reduce((sum, card) => sum + card.starRating, 0);
  return Math.round((total / cards.length) * 10) / 10;
}

/**
 * Validate squad composition against requirements.
 */
export function validateSquadComposition(
  cards: Card[],
  config: SquadConfig,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Check squad size
  if (cards.length !== config.size) {
    errors.push(`Squad must have exactly ${config.size} cards (got ${cards.length})`);
  }

  // Check for duplicates
  const cardIds = cards.map((c) => c.cardId);
  const uniqueIds = new Set(cardIds);
  if (uniqueIds.size !== cardIds.length) {
    errors.push('Squad contains duplicate cards');
  }

  // Check composition requirements
  if (config.composition) {
    for (const [categoryKey, minCount] of Object.entries(config.composition)) {
      const count = cards.filter((c) => c.category === categoryKey).length;
      if (count < minCount) {
        errors.push(`Need at least ${minCount} ${categoryKey} cards (got ${count})`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Autofill a squad by picking the highest-rated cards that satisfy composition rules.
 */
export function autofillSquad(
  availableCards: Card[],
  config: SquadConfig,
): Card[] {
  const squad: Card[] = [];
  const used = new Set<string>();

  // Sort by star rating descending
  const sorted = [...availableCards].sort(
    (a, b) => b.starRating - a.starRating,
  );

  // Fill composition requirements first
  if (config.composition) {
    for (const [categoryKey, minCount] of Object.entries(config.composition)) {
      const categoryCards = sorted.filter(
        (c) => c.category === categoryKey && !used.has(c.cardId),
      );
      const toAdd = categoryCards.slice(0, minCount);
      for (const card of toAdd) {
        squad.push(card);
        used.add(card.cardId);
      }
    }
  }

  // Fill remaining slots with highest-rated unused cards
  const remaining = config.size - squad.length;
  if (remaining > 0) {
    const fillers = sorted.filter((c) => !used.has(c.cardId)).slice(0, remaining);
    squad.push(...fillers);
  }

  return squad;
}
