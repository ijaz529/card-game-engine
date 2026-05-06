import { GameConfig, Card } from '@card-game/core';

/**
 * Generic seed utility for card data.
 * Reads a cards.json file and inserts into the database.
 */
export interface SeedOptions {
  /** Game config for validation */
  config: GameConfig;
  /** Card data array */
  cards: Card[];
  /** Mongoose model for cards */
  cardModel: any;
  /** Whether to clear existing cards first */
  clearExisting?: boolean;
}

export async function seedCards(options: SeedOptions): Promise<{ inserted: number; skipped: number }> {
  const { config, cards, cardModel, clearExisting = false } = options;

  if (clearExisting) {
    await cardModel.deleteMany({});
  }

  let inserted = 0;
  let skipped = 0;

  for (const card of cards) {
    const existing = await cardModel.findOne({ cardId: card.cardId });
    if (existing) {
      skipped++;
      continue;
    }

    // Validate card has required stats
    const missingStats = config.cards.stats
      .filter((s) => s.callable !== false)
      .filter((s) => card.stats[s.key] === undefined);

    if (missingStats.length > 0) {
      console.warn(
        `Card ${card.cardId} missing stats: ${missingStats.map((s) => s.key).join(', ')}`,
      );
    }

    await cardModel.create({
      cardId: card.cardId,
      name: card.name,
      nickname: card.nickname,
      imageUrl: card.imageUrl,
      thumbnailUrl: card.thumbnailUrl,
      starRating: card.starRating,
      category: card.category,
      stats: card.stats,
      metadata: card.metadata,
    });
    inserted++;
  }

  return { inserted, skipped };
}
