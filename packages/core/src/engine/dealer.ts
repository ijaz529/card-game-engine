import { Card, CategoryDefinition } from '../types/card';
import { DealingConfig } from '../config/game-config';

/**
 * Fisher-Yates shuffle (in-place).
 */
export function shuffle<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Filter cards by minimum star rating.
 */
function filterByStarRating(cards: Card[], minStars?: number): Card[] {
  if (!minStars) return cards;
  return cards.filter((c) => c.starRating >= minStars);
}

/**
 * Filter out disabled cards by ID.
 */
function filterDisabled(cards: Card[], disabledIds: string[]): Card[] {
  if (!disabledIds.length) return cards;
  const disabledSet = new Set(disabledIds);
  return cards.filter((c) => !disabledSet.has(c.cardId));
}

/**
 * Filter out cards from disabled metadata values (e.g., disabled eras).
 */
function filterByDisabledMetadata(
  cards: Card[],
  disabledValues: Record<string, string[]>,
): Card[] {
  if (!Object.keys(disabledValues).length) return cards;
  return cards.filter((card) => {
    for (const [key, values] of Object.entries(disabledValues)) {
      if (values.includes(String(card.metadata[key]))) return false;
    }
    return true;
  });
}

/**
 * Deal cards using random mode — simple shuffle and distribute evenly.
 */
function dealRandom(pool: Card[], deckSize: number, playerCount: number): Card[][] {
  const totalNeeded = deckSize * playerCount;
  if (pool.length < totalNeeded) {
    throw new Error(
      `Not enough cards: need ${totalNeeded}, have ${pool.length}`,
    );
  }

  const shuffled = shuffle(pool).slice(0, totalNeeded);
  const decks: Card[][] = [];

  for (let p = 0; p < playerCount; p++) {
    decks.push(shuffled.slice(p * deckSize, (p + 1) * deckSize));
  }

  return decks;
}

/**
 * Deal cards using category-balanced mode.
 * Ensures each player gets the specified distribution of categories.
 */
function dealCategoryBalanced(
  pool: Card[],
  deckSize: number,
  playerCount: number,
  distribution: Record<string, number>,
  categories: CategoryDefinition[],
): Card[][] {
  // Group cards by category
  const byCategory = new Map<string, Card[]>();
  for (const cat of categories) {
    byCategory.set(cat.key, shuffle(pool.filter((c) => c.category === cat.key)));
  }

  // Calculate flexible slots (deckSize - sum of fixed distribution)
  const fixedTotal = Object.values(distribution).reduce((a, b) => a + b, 0);
  const flexibleSlots = deckSize - fixedTotal;

  const decks: Card[][] = [];

  for (let p = 0; p < playerCount; p++) {
    const deck: Card[] = [];

    // Fill fixed category slots
    for (const [catKey, count] of Object.entries(distribution)) {
      const catPool = byCategory.get(catKey);
      if (!catPool || catPool.length < count) {
        throw new Error(
          `Not enough ${catKey} cards: need ${count}, have ${catPool?.length ?? 0}`,
        );
      }
      deck.push(...catPool.splice(0, count));
    }

    // Fill flexible slots from remaining cards
    if (flexibleSlots > 0) {
      const remaining = Array.from(byCategory.values()).flat();
      const shuffledRemaining = shuffle(remaining);
      deck.push(...shuffledRemaining.slice(0, flexibleSlots));
      // Remove used cards from category pools
      const usedIds = new Set(deck.map((c) => c.cardId));
      for (const [key, cards] of byCategory.entries()) {
        byCategory.set(key, cards.filter((c) => !usedIds.has(c.cardId)));
      }
    }

    decks.push(shuffle(deck));
  }

  return decks;
}

// ─── Main Deal Function ───

export interface DealOptions {
  /** All available cards in the game */
  cardPool: Card[];
  /** Cards per player */
  deckSize: number;
  /** Number of players */
  playerCount: number;
  /** Dealing configuration from game config */
  dealingConfig: DealingConfig;
  /** Category definitions (required for category-balanced mode) */
  categories?: CategoryDefinition[];
  /** Card IDs to exclude */
  disabledCardIds?: string[];
  /** Metadata values to exclude (e.g., { era: ['Golden Era'] }) */
  disabledMetadata?: Record<string, string[]>;
}

/**
 * Deal cards to players according to the game's dealing configuration.
 * Returns an array of decks, one per player.
 */
export function deal(options: DealOptions): Card[][] {
  const {
    cardPool,
    deckSize,
    playerCount,
    dealingConfig,
    categories,
    disabledCardIds = [],
    disabledMetadata = {},
  } = options;

  // Apply filters
  let pool = filterDisabled(cardPool, disabledCardIds);
  pool = filterByDisabledMetadata(pool, disabledMetadata);
  pool = filterByStarRating(pool, dealingConfig.minStarRating);

  if (dealingConfig.mode === 'category-balanced') {
    if (!dealingConfig.categoryDistribution || !categories) {
      throw new Error(
        'Category distribution and categories are required for category-balanced dealing',
      );
    }
    return dealCategoryBalanced(
      pool,
      deckSize,
      playerCount,
      dealingConfig.categoryDistribution,
      categories,
    );
  }

  return dealRandom(pool, deckSize, playerCount);
}

/**
 * Calculate the maximum deck size possible given available cards and player count.
 */
export function getMaxDeckSize(
  cardPool: Card[],
  playerCount: number,
  disabledCardIds: string[] = [],
  disabledMetadata: Record<string, string[]> = {},
  minStarRating?: number,
): number {
  let pool = filterDisabled(cardPool, disabledCardIds);
  pool = filterByDisabledMetadata(pool, disabledMetadata);
  pool = filterByStarRating(pool, minStarRating);
  return Math.floor(pool.length / playerCount);
}
