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
  ActiveMatch,
  PlayerState,
  deal,
  coinToss,
} from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';
import { CardEntity, CardDocument } from './schemas/card.schema';
import { MatchEntity, MatchDocument } from './schemas/match.schema';

@Injectable()
export class ArcadeService {
  /** In-memory active matches keyed by matchId */
  private activeMatches = new Map<string, ActiveMatch>();
  /** userId -> matchId lookup for quick access */
  private userMatchMap = new Map<string, string>();

  constructor(
    @InjectModel(CardEntity.name)
    private readonly cardModel: Model<CardDocument>,
    @InjectModel(MatchEntity.name)
    private readonly matchModel: Model<MatchDocument>,
    @Inject(GAME_CONFIG) private readonly config: GameConfig,
  ) {}

  async createCpuMatch(
    userId: string,
    deckSize: number,
    difficulty: string,
    formatKey: string,
    disabledCardIds: string[] = [],
    disabledMetadata: Record<string, string[]> = {},
  ): Promise<ActiveMatch> {
    // Validate format
    const format = this.config.match.formats.find((f) => f.key === formatKey);
    if (!format) {
      throw new BadRequestException(`Unknown format: ${formatKey}`);
    }

    // Validate difficulty
    const difficultyDef = this.config.match.cpuDifficulties.find(
      (d) => d.key === difficulty,
    );
    if (!difficultyDef) {
      throw new BadRequestException(`Unknown difficulty: ${difficulty}`);
    }

    // Validate deck size
    const deckConfig = this.config.match.deckSize;
    if (typeof deckConfig === 'object') {
      if (deckSize < deckConfig.min || deckSize > deckConfig.max) {
        throw new BadRequestException(
          `Deck size must be between ${deckConfig.min} and ${deckConfig.max}`,
        );
      }
    }

    // Load card pool from database
    const allCards = await this.cardModel.find().lean();
    const cardPool: Card[] = allCards.map((c) => ({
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

    const playerCount = format.playerCount || 2;

    // Deal cards
    const decks = deal({
      cardPool,
      deckSize,
      playerCount,
      dealingConfig: this.config.match.dealing,
      categories: this.config.cards.categories,
      disabledCardIds,
      disabledMetadata,
    });

    // Build players
    const players: PlayerState[] = [
      {
        playerId: userId,
        username: 'You',
        deck: decks[0],
        eliminated: false,
        isCpu: false,
      },
    ];

    for (let i = 1; i < playerCount; i++) {
      players.push({
        playerId: `cpu_${i}`,
        username: `CPU ${i}`,
        deck: decks[i],
        eliminated: false,
        isCpu: true,
      });
    }

    const firstCaller = coinToss(players);

    const matchId = `match_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const match: ActiveMatch = {
      matchId,
      type: 'cpu',
      status: 'in_progress',
      formatKey,
      playerCount,
      deckSize,
      difficulty,
      players,
      phase: 'stat_call',
      currentCallerId: firstCaller,
      clashPool: [],
      roundNumber: 1,
      rounds: [],
      startedAt: new Date(),
    };

    // Store in memory
    this.activeMatches.set(matchId, match);
    this.userMatchMap.set(userId, matchId);

    // Persist match record
    await this.matchModel.create({
      type: 'cpu',
      status: 'in_progress',
      formatKey,
      playerCount,
      deckSize,
      difficulty,
      playerIds: players.map((p) => p.playerId),
      coinTossWinnerId: firstCaller,
      startedAt: match.startedAt,
      savedGameState: JSON.stringify(match),
    });

    return match;
  }

  getActiveMatch(userId: string): ActiveMatch | null {
    const matchId = this.userMatchMap.get(userId);
    if (!matchId) return null;
    return this.activeMatches.get(matchId) || null;
  }

  async resumeCpuMatch(matchId: string): Promise<ActiveMatch> {
    // Check in-memory first
    const inMemory = this.activeMatches.get(matchId);
    if (inMemory) return inMemory;

    // Try to load from database
    const record = await this.matchModel.findById(matchId);
    if (!record || !record.savedGameState) {
      throw new NotFoundException('Match not found or cannot be resumed');
    }

    if (record.status === 'completed' || record.status === 'forfeited') {
      throw new BadRequestException('Match is already finished');
    }

    const match: ActiveMatch = JSON.parse(record.savedGameState);

    // Restore to in-memory
    this.activeMatches.set(match.matchId, match);
    for (const player of match.players) {
      if (!player.isCpu) {
        this.userMatchMap.set(player.playerId, match.matchId);
      }
    }

    return match;
  }

  /** Update the in-memory match and persist a snapshot */
  async saveMatchState(match: ActiveMatch): Promise<void> {
    this.activeMatches.set(match.matchId, match);
    await this.matchModel.findOneAndUpdate(
      { 'playerIds.0': match.players[0]?.playerId, status: 'in_progress' },
      { savedGameState: JSON.stringify(match) },
    );
  }

  /** Complete a match and persist final state */
  async completeMatch(
    match: ActiveMatch,
    winnerId: string | null,
    placements: string[],
  ): Promise<void> {
    match.status = 'completed';
    match.completedAt = new Date();

    await this.matchModel.findOneAndUpdate(
      { 'playerIds.0': match.players[0]?.playerId, status: 'in_progress' },
      {
        status: 'completed',
        winnerId,
        placements,
        rounds: match.rounds,
        playerCardCounts: match.players.map((p) => p.deck.length),
        completedAt: match.completedAt,
        savedGameState: null,
      },
    );

    // Clean up in-memory
    this.activeMatches.delete(match.matchId);
    for (const player of match.players) {
      if (!player.isCpu) {
        this.userMatchMap.delete(player.playerId);
      }
    }
  }

  /** Forfeit a match */
  async forfeitMatch(userId: string): Promise<void> {
    const match = this.getActiveMatch(userId);
    if (!match) throw new NotFoundException('No active match found');

    match.status = 'forfeited';
    match.completedAt = new Date();

    // The other player(s) win
    const otherPlayers = match.players.filter((p) => p.playerId !== userId);
    const winnerId = otherPlayers.length === 1 ? otherPlayers[0].playerId : null;
    const placements = [
      ...(winnerId ? [winnerId] : []),
      ...otherPlayers.filter((p) => p.playerId !== winnerId).map((p) => p.playerId),
      userId,
    ];

    await this.matchModel.findOneAndUpdate(
      { 'playerIds.0': match.players[0]?.playerId, status: 'in_progress' },
      {
        status: 'forfeited',
        winnerId,
        placements,
        rounds: match.rounds,
        playerCardCounts: match.players.map((p) => p.deck.length),
        completedAt: match.completedAt,
        savedGameState: null,
      },
    );

    this.activeMatches.delete(match.matchId);
    for (const player of match.players) {
      if (!player.isCpu) {
        this.userMatchMap.delete(player.playerId);
      }
    }
  }
}
