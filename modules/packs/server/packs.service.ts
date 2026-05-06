import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  GameConfig,
  Card,
  PackDefinition,
  PackGuarantee,
  AcquiredFrom,
} from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';
import { CardEntity, CardDocument } from '../../arcade/server/schemas/card.schema';
import { OwnedCardEntity, OwnedCardDocument } from '../../ultimate-team/server/schemas/owned-card.schema';
import { UTService } from '../../ultimate-team/server/ut.service';

/** Track daily pack claims in-memory (production should use Redis or DB) */
const dailyPackClaims = new Map<string, Date>();

@Injectable()
export class PacksService {
  constructor(
    @InjectModel(CardEntity.name)
    private readonly cardModel: Model<CardDocument>,
    @InjectModel(OwnedCardEntity.name)
    private readonly ownedCardModel: Model<OwnedCardDocument>,
    @Inject(GAME_CONFIG) private readonly config: GameConfig,
    private readonly utService: UTService,
  ) {}

  // ─── Available Packs ───

  getAvailablePacks(): PackDefinition[] {
    return (this.config.packs ?? []).sort((a, b) => a.tier - b.tier);
  }

  // ─── Open Pack ───

  async openPack(
    userId: string,
    packKey: string,
  ): Promise<{ cards: (Card & { ownedCardId: string })[] }> {
    const packDef = this.config.packs?.find((p) => p.key === packKey);
    if (!packDef) {
      throw new NotFoundException(`Pack "${packKey}" not found`);
    }

    // Deduct coins
    if (packDef.cost > 0) {
      await this.utService.updateBalance(
        userId,
        -packDef.cost,
        'pack_purchase',
        `Opened ${packDef.name} pack`,
        { packKey },
      );
    }

    // Generate cards
    const cards = await this.generatePackCards(packDef);

    // Add cards to user's club
    const ownedCards = await this.ownedCardModel.insertMany(
      cards.map((card) => ({
        userId,
        cardId: card.cardId,
        acquiredFrom: 'pack' as AcquiredFrom,
        acquiredAt: new Date(),
        tradeable: true,
        locked: false,
      })),
    );

    // Return cards with their owned card IDs
    const result = cards.map((card, i) => ({
      ...card,
      ownedCardId: (ownedCards[i] as any)._id.toString(),
    }));

    return { cards: result };
  }

  // ─── Claim Daily Pack ───

  async claimDailyPack(
    userId: string,
  ): Promise<{ cards: (Card & { ownedCardId: string })[] }> {
    // Check if already claimed today
    const lastClaim = dailyPackClaims.get(userId);
    if (lastClaim) {
      const now = new Date();
      const lastClaimDate = new Date(lastClaim);
      if (
        lastClaimDate.getFullYear() === now.getFullYear() &&
        lastClaimDate.getMonth() === now.getMonth() &&
        lastClaimDate.getDate() === now.getDate()
      ) {
        throw new BadRequestException(
          'Daily pack already claimed today. Come back tomorrow!',
        );
      }
    }

    // Use the lowest-tier pack as the daily pack, or a default config
    const packs = this.getAvailablePacks();
    const dailyPack: PackDefinition = packs[0] ?? {
      key: 'daily',
      name: 'Daily Pack',
      description: 'A free daily pack',
      cost: 0,
      cardCount: 3,
      guarantees: [{ minStars: 1, count: 3 }],
      icon: 'gift',
      tier: 0,
    };

    // Generate cards (no cost for daily)
    const cards = await this.generatePackCards({
      ...dailyPack,
      cost: 0,
    });

    // Add cards to user's club
    const ownedCards = await this.ownedCardModel.insertMany(
      cards.map((card) => ({
        userId,
        cardId: card.cardId,
        acquiredFrom: 'pack' as AcquiredFrom,
        acquiredAt: new Date(),
        tradeable: true,
        locked: false,
      })),
    );

    // Record the claim
    dailyPackClaims.set(userId, new Date());

    const result = cards.map((card, i) => ({
      ...card,
      ownedCardId: (ownedCards[i] as any)._id.toString(),
    }));

    return { cards: result };
  }

  // ─── Card Generation ───

  private async generatePackCards(packDef: PackDefinition): Promise<Card[]> {
    const allCards = await this.cardModel.find().lean();

    if (allCards.length === 0) {
      throw new BadRequestException('No cards available in the card pool');
    }

    const selected: Card[] = [];
    const usedCardIds = new Set<string>();

    // Group cards by star rating for guarantee fulfillment
    const cardsByStars = new Map<number, Card[]>();
    for (const c of allCards) {
      const card = this.toCard(c);
      const stars = card.starRating;
      if (!cardsByStars.has(stars)) {
        cardsByStars.set(stars, []);
      }
      cardsByStars.get(stars)!.push(card);
    }

    // Fulfill guarantees first (sorted by highest minStars first)
    const sortedGuarantees = [...packDef.guarantees].sort(
      (a, b) => b.minStars - a.minStars,
    );

    for (const guarantee of sortedGuarantees) {
      const eligibleCards = this.getCardsWithMinStars(
        cardsByStars,
        guarantee.minStars,
        usedCardIds,
      );

      const shuffled = this.shuffle(eligibleCards);
      const toAdd = shuffled.slice(0, guarantee.count);

      for (const card of toAdd) {
        selected.push(card);
        usedCardIds.add(card.cardId);
      }
    }

    // Fill remaining slots with random cards
    const remaining = packDef.cardCount - selected.length;
    if (remaining > 0) {
      const allAvailable = allCards
        .map((c) => this.toCard(c))
        .filter((c) => !usedCardIds.has(c.cardId));

      const shuffled = this.shuffle(allAvailable);
      const fillers = shuffled.slice(0, remaining);

      for (const card of fillers) {
        selected.push(card);
        usedCardIds.add(card.cardId);
      }
    }

    return selected;
  }

  private getCardsWithMinStars(
    cardsByStars: Map<number, Card[]>,
    minStars: number,
    usedIds: Set<string>,
  ): Card[] {
    const eligible: Card[] = [];
    for (const [stars, cards] of cardsByStars) {
      if (stars >= minStars) {
        for (const card of cards) {
          if (!usedIds.has(card.cardId)) {
            eligible.push(card);
          }
        }
      }
    }
    return eligible;
  }

  private shuffle<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  private toCard(doc: any): Card {
    return {
      cardId: doc.cardId,
      name: doc.name,
      nickname: doc.nickname ?? undefined,
      imageUrl: doc.imageUrl,
      thumbnailUrl: doc.thumbnailUrl ?? undefined,
      starRating: doc.starRating,
      category: doc.category ?? undefined,
      stats: doc.stats,
      metadata: doc.metadata,
    };
  }
}
