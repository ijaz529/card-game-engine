import {
  Injectable,
  Inject,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  GameConfig,
  calculateMatchXp,
  XpCalculationResult,
  DEFAULT_PROGRESSION_CONFIG,
} from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';
import { SeasonEntity, SeasonDocument } from './schemas/season.schema';

interface MatchResultInput {
  isWin: boolean;
  isDraw: boolean;
  opponentDivision?: number;
  isDominant?: boolean;
  isQuick?: boolean;
  currentStreak?: number;
}

@Injectable()
export class ProgressionService {
  private readonly logger = new Logger(ProgressionService.name);

  constructor(
    @InjectModel(SeasonEntity.name)
    private readonly seasonModel: Model<SeasonDocument>,
    @Inject(GAME_CONFIG) private readonly config: GameConfig,
  ) {}

  private get progressionConfig() {
    return {
      ...DEFAULT_PROGRESSION_CONFIG,
      ...this.config.progression,
    };
  }

  private get seasonLength(): number {
    return this.progressionConfig.seasonLength ?? 10;
  }

  private get seasonExpiryDays(): number {
    return this.progressionConfig.seasonExpiryDays ?? 7;
  }

  // ─── Current Season ───

  async getCurrentSeason(userId: string): Promise<SeasonDocument> {
    // Check for existing active season
    let season = await this.seasonModel.findOne({
      userId,
      completed: false,
    });

    if (season) {
      // Check if expired
      if (new Date() > season.expiresAt) {
        await this.completeSeason(season);
        season = null;
      } else {
        return season;
      }
    }

    // Create new season
    const lastSeason = await this.seasonModel
      .findOne({ userId })
      .sort({ seasonNumber: -1 });

    const seasonNumber = lastSeason ? lastSeason.seasonNumber + 1 : 1;
    const startDivision = lastSeason?.endDivision ?? this.getStartingDivision();

    const now = new Date();
    const expiresAt = new Date(now);
    expiresAt.setDate(expiresAt.getDate() + this.seasonExpiryDays);

    const newSeason = await this.seasonModel.create({
      userId,
      seasonNumber,
      startDivision,
      matchesPlayed: 0,
      wins: 0,
      losses: 0,
      xpEarned: 0,
      trophiesEarned: 0,
      completed: false,
      startedAt: now,
      expiresAt,
    });

    this.logger.log(
      `Created season ${seasonNumber} for user ${userId} in division ${startDivision}`,
    );

    return newSeason;
  }

  // ─── Record Match Result ───

  async recordMatchResult(
    userId: string,
    input: MatchResultInput,
  ): Promise<{ season: SeasonDocument; xpResult: XpCalculationResult }> {
    const season = await this.getCurrentSeason(userId);

    const xpResult = calculateMatchXp(
      {
        isWin: input.isWin,
        isDraw: input.isDraw,
        currentStreak: input.currentStreak ?? 0,
        isDominant: input.isDominant ?? false,
        isQuick: input.isQuick ?? false,
        opponentDivision: input.opponentDivision,
        playerDivision: season.startDivision,
      },
      this.progressionConfig as any,
    );

    season.matchesPlayed += 1;
    if (input.isWin) {
      season.wins += 1;
    } else if (!input.isDraw) {
      season.losses += 1;
    }
    season.xpEarned += xpResult.totalXp;
    season.trophiesEarned += xpResult.trophies;

    await season.save();

    // Check if season is complete
    await this.checkSeasonCompletion(userId);

    return { season, xpResult };
  }

  // ─── Season Completion ───

  async checkSeasonCompletion(userId: string): Promise<boolean> {
    const season = await this.seasonModel.findOne({
      userId,
      completed: false,
    });

    if (!season) return false;

    const isExpired = new Date() > season.expiresAt;
    const matchesComplete = season.matchesPlayed >= this.seasonLength;

    if (isExpired || matchesComplete) {
      await this.completeSeason(season);
      return true;
    }

    return false;
  }

  private async completeSeason(season: SeasonDocument): Promise<void> {
    const endDivision = await this.calculateEndDivision(
      season.startDivision,
      season.trophiesEarned,
    );

    season.completed = true;
    season.completedAt = new Date();
    season.endDivision = endDivision;
    await season.save();

    this.logger.log(
      `Season ${season.seasonNumber} completed for user ${season.userId}: div ${season.startDivision} -> ${endDivision}`,
    );
  }

  private async calculateEndDivision(
    startDivision: number,
    trophiesEarned: number,
  ): Promise<number> {
    const divisions = this.progressionConfig.divisions;
    if (!divisions || divisions.length === 0) {
      return startDivision;
    }

    const currentDiv = divisions.find((d) => d.level === startDivision);
    if (!currentDiv) return startDivision;

    // Check promotion
    if (trophiesEarned >= currentDiv.promotionThreshold) {
      const higherDiv = divisions.find((d) => d.level === startDivision - 1);
      return higherDiv ? higherDiv.level : startDivision;
    }

    // Check relegation
    if (trophiesEarned <= currentDiv.relegationThreshold) {
      const lowerDiv = divisions.find((d) => d.level === startDivision + 1);
      return lowerDiv ? lowerDiv.level : startDivision;
    }

    return startDivision;
  }

  // ─── Promotion / Relegation ───

  async promoteOrRelegate(
    userId: string,
  ): Promise<{ newDivision: number; change: 'promoted' | 'relegated' | 'stayed' }> {
    const lastSeason = await this.seasonModel
      .findOne({ userId, completed: true })
      .sort({ seasonNumber: -1 });

    if (!lastSeason || lastSeason.endDivision == null) {
      return { newDivision: this.getStartingDivision(), change: 'stayed' };
    }

    let change: 'promoted' | 'relegated' | 'stayed' = 'stayed';
    if (lastSeason.endDivision < lastSeason.startDivision) {
      change = 'promoted';
    } else if (lastSeason.endDivision > lastSeason.startDivision) {
      change = 'relegated';
    }

    return { newDivision: lastSeason.endDivision, change };
  }

  // ─── Leaderboards ───

  async getDivisionRankings(
    division: number,
    limit = 50,
  ): Promise<SeasonDocument[]> {
    return this.seasonModel
      .find({ startDivision: division, completed: false })
      .sort({ trophiesEarned: -1 })
      .limit(limit)
      .exec();
  }

  async getGlobalRankings(limit = 100): Promise<SeasonDocument[]> {
    return this.seasonModel
      .find({ completed: false })
      .sort({ trophiesEarned: -1 })
      .limit(limit)
      .exec();
  }

  // ─── Season History ───

  async getSeasonHistory(userId: string): Promise<SeasonDocument[]> {
    return this.seasonModel
      .find({ userId, completed: true })
      .sort({ seasonNumber: -1 })
      .limit(20)
      .exec();
  }

  // ─── Helpers ───

  private getStartingDivision(): number {
    const divisions = this.progressionConfig.divisions;
    if (!divisions || divisions.length === 0) return 10;
    // Start at lowest division (highest level number)
    return Math.max(...divisions.map((d) => d.level));
  }
}
