import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GameConfig, EscrowStatus, WagerEntry } from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';
import { WagerEntity, WagerDocument } from './schemas/wager.schema';

@Injectable()
export class WagersService {
  private readonly logger = new Logger(WagersService.name);

  constructor(
    @InjectModel(WagerEntity.name)
    private readonly wagerModel: Model<WagerDocument>,
    @Inject(GAME_CONFIG) private readonly config: GameConfig,
  ) {}

  // ─── Coin Wager ───

  async createCoinWager(
    matchId: string,
    player1Id: string,
    player2Id: string,
    amount: number,
  ): Promise<WagerDocument> {
    const wagerConfig = this.config.wagers;
    if (!wagerConfig?.coinWagers) {
      throw new BadRequestException('Coin wagers are not enabled');
    }

    // Validate amount is an allowed tier
    if (wagerConfig.coinTiers?.length) {
      if (!wagerConfig.coinTiers.includes(amount)) {
        throw new BadRequestException(
          `Invalid wager amount. Allowed tiers: ${wagerConfig.coinTiers.join(', ')}`,
        );
      }
    }

    if (amount <= 0) {
      throw new BadRequestException('Wager amount must be positive');
    }

    // Check for existing wager on this match
    const existing = await this.wagerModel.findOne({ matchId });
    if (existing) {
      throw new BadRequestException('A wager already exists for this match');
    }

    // Validate coin balances via UT service (balance check is done externally
    // before calling this method — the controller or gateway should verify).
    // Here we create the escrow record.

    const entries: WagerEntry[] = [
      { playerId: player1Id, coinAmount: amount },
      { playerId: player2Id, coinAmount: amount },
    ];

    const wager = await this.wagerModel.create({
      matchId,
      type: 'coins',
      status: 'active' as EscrowStatus,
      entries,
      winnerId: null,
      resolvedAt: null,
    });

    this.logger.log(
      `Coin wager created: ${matchId} — ${amount} coins from ${player1Id} and ${player2Id}`,
    );

    return wager as WagerDocument;
  }

  // ─── Card Wager ───

  async createCardWager(
    matchId: string,
    player1Id: string,
    card1Id: string,
    card1StarRating: number,
    player2Id: string,
    card2Id: string,
    card2StarRating: number,
  ): Promise<WagerDocument> {
    const wagerConfig = this.config.wagers;
    if (!wagerConfig?.cardWagers) {
      throw new BadRequestException('Card wagers are not enabled');
    }

    // Validate star rating tolerance
    const tolerance = wagerConfig.cardStarTolerance ?? 0.5;
    if (Math.abs(card1StarRating - card2StarRating) > tolerance) {
      throw new BadRequestException(
        `Card star ratings differ by more than ${tolerance}. ` +
          `Card 1: ${card1StarRating}, Card 2: ${card2StarRating}`,
      );
    }

    // Check for existing wager on this match
    const existing = await this.wagerModel.findOne({ matchId });
    if (existing) {
      throw new BadRequestException('A wager already exists for this match');
    }

    const entries: WagerEntry[] = [
      { playerId: player1Id, cardId: card1Id, cardStarRating: card1StarRating },
      { playerId: player2Id, cardId: card2Id, cardStarRating: card2StarRating },
    ];

    const wager = await this.wagerModel.create({
      matchId,
      type: 'card',
      status: 'active' as EscrowStatus,
      entries,
      winnerId: null,
      resolvedAt: null,
    });

    this.logger.log(
      `Card wager created: ${matchId} — ${card1Id} vs ${card2Id}`,
    );

    return wager as WagerDocument;
  }

  // ─── Resolution ───

  async resolveWager(
    matchId: string,
    winnerId: string | null,
  ): Promise<{
    wager: WagerDocument;
    payout: { type: 'coins'; amount: number } | { type: 'card'; cardId: string } | null;
  }> {
    const wager = await this.wagerModel.findOne({ matchId, status: 'active' });
    if (!wager) {
      throw new NotFoundException('No active wager found for this match');
    }

    // Draw — refund both
    if (winnerId === null) {
      return this.refundWager(matchId).then((w) => ({ wager: w, payout: null }));
    }

    const winnerEntry = wager.entries.find((e) => e.playerId === winnerId);
    if (!winnerEntry) {
      throw new BadRequestException('Winner is not a participant of this wager');
    }

    wager.winnerId = winnerId;
    wager.status = 'resolved';
    wager.resolvedAt = new Date();
    await wager.save();

    const multiplier = this.config.wagers?.coinPayoutMultiplier ?? 2;

    let payout: { type: 'coins'; amount: number } | { type: 'card'; cardId: string };

    if (wager.type === 'coins') {
      const perPlayer = winnerEntry.coinAmount ?? 0;
      payout = { type: 'coins', amount: perPlayer * multiplier };
    } else {
      // Card wager — winner gets opponent's card
      const loserEntry = wager.entries.find((e) => e.playerId !== winnerId)!;
      payout = { type: 'card', cardId: loserEntry.cardId! };
    }

    this.logger.log(`Wager resolved: ${matchId} — winner: ${winnerId}`);
    return { wager: wager as WagerDocument, payout };
  }

  // ─── Refund ───

  async refundWager(matchId: string): Promise<WagerDocument> {
    const wager = await this.wagerModel.findOne({
      matchId,
      status: { $in: ['pending', 'active'] },
    });

    if (!wager) {
      throw new NotFoundException('No refundable wager found for this match');
    }

    wager.status = 'refunded';
    wager.resolvedAt = new Date();
    await wager.save();

    this.logger.log(`Wager refunded: ${matchId}`);
    return wager as WagerDocument;
  }

  // ─── Query ───

  async getActiveWager(matchId: string): Promise<WagerDocument | null> {
    return this.wagerModel.findOne({ matchId }).lean() as any;
  }
}
