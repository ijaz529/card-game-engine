import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  GameConfig,
  Card,
  TransactionType,
  OwnedCard,
  AcquiredFrom,
  calculateSquadRating,
  validateSquadComposition,
  autofillSquad,
} from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';
import { OwnedCardEntity, OwnedCardDocument } from './schemas/owned-card.schema';
import { SquadEntity, SquadDocument } from './schemas/squad.schema';
import { TransactionEntity, TransactionDocument } from './schemas/transaction.schema';
import { CardEntity, CardDocument } from '../../arcade/server/schemas/card.schema';

interface ClubFilters {
  page?: number;
  limit?: number;
  category?: string;
  stars?: number;
  search?: string;
}

@Injectable()
export class UTService {
  constructor(
    @InjectModel(OwnedCardEntity.name)
    private readonly ownedCardModel: Model<OwnedCardDocument>,
    @InjectModel(SquadEntity.name)
    private readonly squadModel: Model<SquadDocument>,
    @InjectModel(TransactionEntity.name)
    private readonly transactionModel: Model<TransactionDocument>,
    @InjectModel(CardEntity.name)
    private readonly cardModel: Model<CardDocument>,
    @Inject(GAME_CONFIG) private readonly config: GameConfig,
  ) {}

  // ─── Onboarding ───

  async onboard(
    userId: string,
    countryOrMetadata: Record<string, string | number | boolean> = {},
  ): Promise<{ cards: OwnedCardDocument[]; balance: number }> {
    // Check if user already has cards (already onboarded)
    const existingCards = await this.ownedCardModel.countDocuments({ userId });
    if (existingCards > 0) {
      throw new ConflictException('User has already been onboarded');
    }

    const squadConfig = this.config.squad;
    if (!squadConfig) {
      throw new BadRequestException('Squad config is not defined');
    }

    const packSize = squadConfig.starterPackSize;

    // Build query filter from metadata
    const cardFilter: Record<string, any> = {};
    for (const [key, value] of Object.entries(countryOrMetadata)) {
      cardFilter[`metadata.${key}`] = value;
    }

    // Fetch card pool, preferring cards matching the user's metadata
    let cardPool = await this.cardModel
      .find(Object.keys(cardFilter).length > 0 ? cardFilter : {})
      .lean();

    // If not enough cards match, fill from the entire pool
    if (cardPool.length < packSize) {
      cardPool = await this.cardModel.find().lean();
    }

    // Shuffle and pick starter cards
    const shuffled = cardPool.sort(() => Math.random() - 0.5);
    const starterCards = shuffled.slice(0, packSize);

    // Create owned card records
    const ownedCards = await this.ownedCardModel.insertMany(
      starterCards.map((card) => ({
        userId,
        cardId: card.cardId,
        acquiredFrom: 'starter' as AcquiredFrom,
        acquiredAt: new Date(),
        tradeable: false,
        locked: false,
      })),
    );

    // Set starter balance
    const economyConfig = this.config.economy;
    const starterBalance = economyConfig?.starterBalance ?? 1000;

    await this.updateBalance(
      userId,
      starterBalance,
      'admin_adjustment',
      'Starter balance for new Ultimate Team account',
    );

    return { cards: ownedCards as OwnedCardDocument[], balance: starterBalance };
  }

  // ─── Club ───

  async getClub(userId: string, filters: ClubFilters = {}) {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const skip = (page - 1) * limit;

    // Build filter for owned cards
    const query: Record<string, any> = { userId };

    // If category or stars or search filter, we need to join with card data
    let cardIdFilter: string[] | null = null;

    if (filters.category || filters.stars || filters.search) {
      const cardQuery: Record<string, any> = {};
      if (filters.category) cardQuery.category = filters.category;
      if (filters.stars) cardQuery.starRating = filters.stars;
      if (filters.search) {
        cardQuery.name = { $regex: filters.search, $options: 'i' };
      }
      const matchingCards = await this.cardModel
        .find(cardQuery)
        .select('cardId')
        .lean();
      cardIdFilter = matchingCards.map((c) => c.cardId);
      query.cardId = { $in: cardIdFilter };
    }

    const [cards, total] = await Promise.all([
      this.ownedCardModel
        .find(query)
        .sort({ acquiredAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.ownedCardModel.countDocuments(query),
    ]);

    // Resolve card details
    const cardIds = [...new Set(cards.map((c) => c.cardId))];
    const cardDetails = await this.cardModel
      .find({ cardId: { $in: cardIds } })
      .lean();
    const cardMap = new Map(cardDetails.map((c) => [c.cardId, c]));

    const enrichedCards = cards.map((ownedCard) => ({
      ...ownedCard,
      card: cardMap.get(ownedCard.cardId) ?? null,
    }));

    return {
      data: enrichedCards,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1,
      },
    };
  }

  // ─── Balance ───

  async getBalance(userId: string): Promise<number> {
    const lastTx = await this.transactionModel
      .findOne({ userId })
      .sort({ createdAt: -1 })
      .select('balanceAfter')
      .lean();

    return lastTx?.balanceAfter ?? 0;
  }

  async updateBalance(
    userId: string,
    amount: number,
    type: TransactionType,
    description: string,
    metadata?: Record<string, any>,
  ): Promise<{ balance: number; transaction: TransactionDocument }> {
    const currentBalance = await this.getBalance(userId);
    const newBalance = currentBalance + amount;

    if (newBalance < 0) {
      throw new BadRequestException('Insufficient balance');
    }

    const transaction = await this.transactionModel.create({
      userId,
      type,
      amount,
      balanceAfter: newBalance,
      description,
      metadata: metadata ?? null,
    });

    return { balance: newBalance, transaction: transaction as TransactionDocument };
  }

  // ─── Squad ───

  async getSquad(userId: string) {
    let squad = await this.squadModel.findOne({ userId }).lean();

    if (!squad) {
      // Create empty squad
      squad = await this.squadModel.create({
        userId,
        cardIds: [],
        formatKey: null,
        squadRating: 0,
      });
      squad = squad.toObject();
    }

    // Resolve owned cards and their card data
    const ownedCards = await this.ownedCardModel
      .find({ _id: { $in: squad.cardIds } })
      .lean();

    const cardIds = ownedCards.map((oc) => oc.cardId);
    const cardDetails = await this.cardModel
      .find({ cardId: { $in: cardIds } })
      .lean();
    const cardMap = new Map(cardDetails.map((c) => [c.cardId, c]));

    const cards = ownedCards.map((oc) => ({
      ...oc,
      card: cardMap.get(oc.cardId) ?? null,
    }));

    return {
      userId: squad.userId,
      cardIds: squad.cardIds,
      cards,
      formatKey: squad.formatKey,
      squadRating: squad.squadRating,
    };
  }

  async updateSquad(
    userId: string,
    cardIds: string[],
  ): Promise<{ squadRating: number }> {
    const squadConfig = this.config.squad;
    if (!squadConfig) {
      throw new BadRequestException('Squad config is not defined');
    }

    // Verify all cards belong to the user
    const ownedCards = await this.ownedCardModel
      .find({ _id: { $in: cardIds }, userId })
      .lean();

    if (ownedCards.length !== cardIds.length) {
      throw new BadRequestException(
        'One or more cards are not owned by this user',
      );
    }

    // Check for locked cards (in listing or wager)
    const lockedCards = ownedCards.filter(
      (c) => c.locked && c.lockReason !== 'squad',
    );
    if (lockedCards.length > 0) {
      throw new BadRequestException(
        'One or more selected cards are locked (in listing or wager)',
      );
    }

    // Resolve card data for validation
    const resolvedCardIds = ownedCards.map((oc) => oc.cardId);
    const cardDetails = await this.cardModel
      .find({ cardId: { $in: resolvedCardIds } })
      .lean();

    const cards: Card[] = cardDetails.map((c) => ({
      cardId: c.cardId,
      name: c.name,
      nickname: c.nickname ?? undefined,
      imageUrl: c.imageUrl,
      thumbnailUrl: c.thumbnailUrl ?? undefined,
      starRating: c.starRating,
      category: c.category ?? undefined,
      stats: c.stats,
      metadata: c.metadata,
    }));

    // Validate composition
    const validation = validateSquadComposition(cards, squadConfig);
    if (!validation.valid) {
      throw new BadRequestException(validation.errors.join('; '));
    }

    const squadRating = calculateSquadRating(cards);

    // Unlock old squad cards
    const existingSquad = await this.squadModel.findOne({ userId }).lean();
    if (existingSquad && existingSquad.cardIds.length > 0) {
      await this.ownedCardModel.updateMany(
        { _id: { $in: existingSquad.cardIds }, userId, lockReason: 'squad' },
        { locked: false, lockReason: null },
      );
    }

    // Lock new squad cards
    await this.ownedCardModel.updateMany(
      { _id: { $in: cardIds }, userId },
      { locked: true, lockReason: 'squad' },
    );

    // Upsert squad
    await this.squadModel.findOneAndUpdate(
      { userId },
      { cardIds, squadRating },
      { upsert: true, new: true },
    );

    return { squadRating };
  }

  async autofillSquadForUser(userId: string) {
    const squadConfig = this.config.squad;
    if (!squadConfig) {
      throw new BadRequestException('Squad config is not defined');
    }

    // Get all unlocked owned cards
    const ownedCards = await this.ownedCardModel
      .find({ userId, $or: [{ locked: false }, { lockReason: 'squad' }] })
      .lean();

    // Resolve card data
    const cardIds = ownedCards.map((oc) => oc.cardId);
    const cardDetails = await this.cardModel
      .find({ cardId: { $in: cardIds } })
      .lean();
    const cardMap = new Map(cardDetails.map((c) => [c.cardId, c]));

    const availableCards: Card[] = ownedCards
      .map((oc) => {
        const detail = cardMap.get(oc.cardId);
        if (!detail) return null;
        return {
          cardId: detail.cardId,
          name: detail.name,
          nickname: detail.nickname ?? undefined,
          imageUrl: detail.imageUrl,
          thumbnailUrl: detail.thumbnailUrl ?? undefined,
          starRating: detail.starRating,
          category: detail.category ?? undefined,
          stats: detail.stats,
          metadata: detail.metadata,
        } as Card;
      })
      .filter((c): c is Card => c !== null);

    // Use core autofill algorithm
    const selectedCards = autofillSquad(availableCards, squadConfig);

    // Map back to owned card IDs
    const selectedCardIds = selectedCards.map((card) => card.cardId);
    const selectedOwnedCardIds = ownedCards
      .filter((oc) => selectedCardIds.includes(oc.cardId))
      .map((oc) => (oc as any)._id.toString());

    // Update the squad
    return this.updateSquad(userId, selectedOwnedCardIds);
  }

  // ─── Quick Sell ───

  async getQuickSellValue(userId: string, ownedCardId: string): Promise<number> {
    const ownedCard = await this.ownedCardModel.findOne({
      _id: ownedCardId,
      userId,
    });

    if (!ownedCard) {
      throw new NotFoundException('Owned card not found');
    }

    const cardDetail = await this.cardModel
      .findOne({ cardId: ownedCard.cardId })
      .lean();

    if (!cardDetail) {
      throw new NotFoundException('Card data not found');
    }

    const quickSellValues = this.config.economy?.quickSellValues ?? {};
    return quickSellValues[cardDetail.starRating] ?? 0;
  }

  async quickSell(
    userId: string,
    ownedCardId: string,
  ): Promise<{ coins: number; balance: number }> {
    const ownedCard = await this.ownedCardModel.findOne({
      _id: ownedCardId,
      userId,
    });

    if (!ownedCard) {
      throw new NotFoundException('Owned card not found');
    }

    if (ownedCard.locked) {
      throw new BadRequestException(
        `Card is locked (${ownedCard.lockReason}). Remove it first.`,
      );
    }

    if (!ownedCard.tradeable) {
      throw new BadRequestException('This card cannot be sold');
    }

    const cardDetail = await this.cardModel
      .findOne({ cardId: ownedCard.cardId })
      .lean();

    if (!cardDetail) {
      throw new NotFoundException('Card data not found');
    }

    const quickSellValues = this.config.economy?.quickSellValues ?? {};
    const sellValue = quickSellValues[cardDetail.starRating] ?? 0;

    if (sellValue <= 0) {
      throw new BadRequestException('This card has no quick-sell value');
    }

    // Add coins
    const { balance } = await this.updateBalance(
      userId,
      sellValue,
      'quick_sell',
      `Quick sold ${cardDetail.name} (${cardDetail.starRating} star)`,
      { cardId: ownedCard.cardId, ownedCardId },
    );

    // Remove the owned card
    await this.ownedCardModel.deleteOne({ _id: ownedCardId });

    return { coins: sellValue, balance };
  }
}
