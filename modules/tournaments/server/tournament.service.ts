import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  GameConfig,
  TournamentSlot,
  TournamentMatch,
  TournamentRound,
} from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';
import { TournamentEntity, TournamentDocument } from './schemas/tournament.schema';

interface QueueEntry {
  userId: string;
  username: string;
  joinedAt: number;
}

const ROUND_ORDER: TournamentRound[] = ['quarter_final', 'semi_final', 'final'];

@Injectable()
export class TournamentService {
  private readonly logger = new Logger(TournamentService.name);
  private queue: QueueEntry[] = [];
  private queueTimer: NodeJS.Timeout | null = null;

  /** Callback invoked when a tournament is created from the queue */
  onTournamentCreated?: (tournamentId: string, slots: TournamentSlot[]) => void;
  /** Callback invoked when a match is ready */
  onMatchReady?: (tournamentId: string, match: TournamentMatch) => void;
  /** Callback invoked when a match result is recorded */
  onMatchResult?: (tournamentId: string, match: TournamentMatch) => void;
  /** Callback invoked when tournament completes */
  onTournamentComplete?: (tournamentId: string) => void;

  constructor(
    @InjectModel(TournamentEntity.name)
    private readonly tournamentModel: Model<TournamentDocument>,
    @Inject(GAME_CONFIG) private readonly config: GameConfig,
  ) {}

  private get tournamentConfig() {
    return this.config.tournaments!;
  }

  // ─── Queue Management ───

  getQueueCount(): number {
    return this.queue.length;
  }

  async joinQueue(userId: string, username: string): Promise<{ position: number; total: number }> {
    // Prevent duplicate joins
    if (this.queue.some((e) => e.userId === userId)) {
      const position = this.queue.findIndex((e) => e.userId === userId) + 1;
      return { position, total: this.queue.length };
    }

    this.queue.push({ userId, username, joinedAt: Date.now() });

    // Check if we have enough players to start
    if (this.queue.length >= this.tournamentConfig.size) {
      await this.startFromQueue();
      return { position: 0, total: 0 };
    }

    // Start or reset timeout timer for CPU fill
    this.resetQueueTimer();

    return { position: this.queue.length, total: this.queue.length };
  }

  leaveQueue(userId: string): void {
    this.queue = this.queue.filter((e) => e.userId !== userId);
    if (this.queue.length === 0 && this.queueTimer) {
      clearTimeout(this.queueTimer);
      this.queueTimer = null;
    }
  }

  private resetQueueTimer(): void {
    if (this.queueTimer) {
      clearTimeout(this.queueTimer);
    }

    this.queueTimer = setTimeout(async () => {
      if (this.queue.length > 0) {
        await this.startFromQueue();
      }
    }, this.tournamentConfig.queueTimeout * 1000);
  }

  private async startFromQueue(): Promise<void> {
    if (this.queueTimer) {
      clearTimeout(this.queueTimer);
      this.queueTimer = null;
    }

    const size = this.tournamentConfig.size;
    const entries = this.queue.splice(0, size);

    // Build slots from real players
    const slots: TournamentSlot[] = entries.map((entry, index) => ({
      playerId: entry.userId,
      username: entry.username,
      isCpu: false,
      seed: index + 1,
    }));

    // Fill remaining with CPU
    while (slots.length < size) {
      const cpuIndex = slots.length + 1;
      slots.push({
        playerId: `cpu_tournament_${cpuIndex}_${Date.now()}`,
        username: `CPU ${cpuIndex}`,
        isCpu: true,
        seed: cpuIndex,
      });
    }

    await this.createTournament(slots);
  }

  // ─── Tournament Lifecycle ───

  async createTournament(slots: TournamentSlot[]): Promise<TournamentDocument> {
    const size = slots.length;
    const matches = this.buildBracket(slots, size);

    const tournament = await this.tournamentModel.create({
      status: 'in_progress',
      size,
      slots,
      matches,
      prizes: this.tournamentConfig.prizes,
      startedAt: new Date(),
    });

    this.logger.log(`Tournament ${tournament.id} created with ${size} players`);
    this.onTournamentCreated?.(tournament.id, slots);

    // Auto-resolve any CPU-vs-CPU matches in the first round
    await this.autoResolveCpuMatches(tournament.id);

    return tournament;
  }

  private buildBracket(slots: TournamentSlot[], size: number): TournamentMatch[] {
    const matches: TournamentMatch[] = [];

    // Determine rounds based on size
    const firstRound = this.getFirstRound(size);
    const matchCount = size / 2;

    // Create first round matches (QF for 8 players)
    for (let i = 0; i < matchCount; i++) {
      // Standard bracket seeding: 1v8, 2v7, 3v6, 4v5
      const p1 = slots[i] ?? null;
      const p2 = slots[size - 1 - i] ?? null;

      matches.push({
        round: firstRound,
        matchIndex: i,
        player1: p1,
        player2: p2,
        completed: false,
      });
    }

    // Create placeholder matches for subsequent rounds
    const remainingRounds = ROUND_ORDER.slice(ROUND_ORDER.indexOf(firstRound) + 1);
    let prevMatchCount = matchCount;
    for (const round of remainingRounds) {
      const roundMatchCount = prevMatchCount / 2;
      for (let i = 0; i < roundMatchCount; i++) {
        matches.push({
          round,
          matchIndex: i,
          player1: null,
          player2: null,
          completed: false,
        });
      }
      prevMatchCount = roundMatchCount;
    }

    return matches;
  }

  private getFirstRound(size: number): TournamentRound {
    if (size >= 8) return 'quarter_final';
    if (size >= 4) return 'semi_final';
    return 'final';
  }

  async reportResult(
    tournamentId: string,
    matchIndex: number,
    round: TournamentRound,
    winnerId: string,
  ): Promise<TournamentDocument> {
    const tournament = await this.tournamentModel.findById(tournamentId);
    if (!tournament) {
      throw new NotFoundException('Tournament not found');
    }

    if (tournament.status !== 'in_progress') {
      throw new BadRequestException('Tournament is not in progress');
    }

    const match = tournament.matches.find(
      (m) => m.round === round && m.matchIndex === matchIndex,
    );
    if (!match) {
      throw new NotFoundException('Match not found in tournament');
    }

    if (match.completed) {
      throw new BadRequestException('Match already completed');
    }

    // Validate winner is a participant
    const isValidWinner =
      match.player1?.playerId === winnerId ||
      match.player2?.playerId === winnerId;
    if (!isValidWinner) {
      throw new BadRequestException('Winner is not a participant in this match');
    }

    match.winnerId = winnerId;
    match.completed = true;

    this.onMatchResult?.(tournamentId, match);

    // Try to advance the round
    await this.advanceRound(tournament);

    await tournament.save();

    // Auto-resolve CPU-vs-CPU matches in newly created rounds
    await this.autoResolveCpuMatches(tournamentId);

    return tournament;
  }

  private async advanceRound(tournament: TournamentDocument): Promise<void> {
    // Get all unique rounds that have matches
    const roundsInBracket = [...new Set(tournament.matches.map((m) => m.round))];

    for (const round of roundsInBracket) {
      const roundMatches = tournament.matches.filter((m) => m.round === round);
      const allComplete = roundMatches.every((m) => m.completed);

      if (!allComplete) continue;

      const roundIndex = ROUND_ORDER.indexOf(round);
      const nextRound = ROUND_ORDER[roundIndex + 1];

      if (!nextRound) {
        // This was the final - tournament is complete
        tournament.status = 'completed';
        tournament.completedAt = new Date();
        this.logger.log(`Tournament ${tournament.id} completed`);
        this.onTournamentComplete?.(tournament.id);
        return;
      }

      // Advance winners to next round
      const nextRoundMatches = tournament.matches.filter(
        (m) => m.round === nextRound,
      );

      for (let i = 0; i < roundMatches.length; i += 2) {
        const nextMatchIndex = Math.floor(i / 2);
        const nextMatch = nextRoundMatches.find(
          (m) => m.matchIndex === nextMatchIndex,
        );

        if (!nextMatch) continue;

        const winner1 = this.findSlotByPlayerId(
          tournament.slots,
          roundMatches[i].winnerId!,
        );
        const winner2 = roundMatches[i + 1]
          ? this.findSlotByPlayerId(
              tournament.slots,
              roundMatches[i + 1].winnerId!,
            )
          : null;

        nextMatch.player1 = winner1;
        nextMatch.player2 = winner2;

        if (winner1 && winner2) {
          this.onMatchReady?.(tournament.id, nextMatch);
        }
      }
    }
  }

  private findSlotByPlayerId(
    slots: TournamentSlot[],
    playerId: string,
  ): TournamentSlot | null {
    return slots.find((s) => s.playerId === playerId) ?? null;
  }

  private async autoResolveCpuMatches(tournamentId: string): Promise<void> {
    const tournament = await this.tournamentModel.findById(tournamentId);
    if (!tournament || tournament.status !== 'in_progress') return;

    let resolved = false;

    for (const match of tournament.matches) {
      if (match.completed) continue;
      if (!match.player1 || !match.player2) continue;

      if (match.player1.isCpu && match.player2.isCpu) {
        // Random winner for CPU-vs-CPU
        const winner = Math.random() < 0.5 ? match.player1 : match.player2;
        match.winnerId = winner.playerId;
        match.completed = true;
        resolved = true;

        this.logger.log(
          `Auto-resolved CPU match: ${match.player1.username} vs ${match.player2.username} -> ${winner.username}`,
        );
      }
    }

    if (resolved) {
      await this.advanceRound(tournament);
      await tournament.save();
      // Recursively check for new CPU-vs-CPU matches created by advancement
      await this.autoResolveCpuMatches(tournamentId);
    }
  }

  // ─── Queries ───

  async getTournament(tournamentId: string): Promise<TournamentDocument> {
    const tournament = await this.tournamentModel.findById(tournamentId);
    if (!tournament) {
      throw new NotFoundException('Tournament not found');
    }
    return tournament;
  }

  async getMyTournaments(userId: string): Promise<TournamentDocument[]> {
    return this.tournamentModel
      .find({ 'slots.playerId': userId })
      .sort({ createdAt: -1 })
      .limit(20)
      .exec();
  }

  async getAvailableTournaments(): Promise<TournamentDocument[]> {
    return this.tournamentModel
      .find({ status: { $in: ['queuing', 'in_progress'] } })
      .sort({ createdAt: -1 })
      .limit(20)
      .exec();
  }

  // ─── Forfeit ───

  async forfeit(tournamentId: string, userId: string): Promise<TournamentDocument> {
    const tournament = await this.tournamentModel.findById(tournamentId);
    if (!tournament) {
      throw new NotFoundException('Tournament not found');
    }

    if (tournament.status !== 'in_progress') {
      throw new BadRequestException('Tournament is not in progress');
    }

    // Find the user's current active match
    const activeMatch = tournament.matches.find(
      (m) =>
        !m.completed &&
        (m.player1?.playerId === userId || m.player2?.playerId === userId),
    );

    if (!activeMatch) {
      throw new BadRequestException('No active match found for user');
    }

    // Determine opponent as winner
    const winnerId =
      activeMatch.player1?.playerId === userId
        ? activeMatch.player2?.playerId
        : activeMatch.player1?.playerId;

    if (!winnerId) {
      throw new BadRequestException('Cannot determine opponent');
    }

    activeMatch.winnerId = winnerId;
    activeMatch.completed = true;

    this.onMatchResult?.(tournamentId, activeMatch);

    await this.advanceRound(tournament);
    await tournament.save();
    await this.autoResolveCpuMatches(tournamentId);

    return tournament;
  }
}
