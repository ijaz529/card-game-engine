import {
  Injectable,
  Inject,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GameConfig, DailyStreakReward } from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';
import {
  DailyStreakEntity,
  DailyStreakDocument,
} from './schemas/daily-streak.schema';

interface StreakInfo {
  currentStreak: number;
  claimedToday: boolean;
  todayReward: DailyStreakReward | null;
  nextReward: DailyStreakReward | null;
  allRewards: DailyStreakReward[];
}

interface ClaimResult {
  reward: DailyStreakReward;
  newStreak: number;
}

@Injectable()
export class DailyRewardsService {
  private readonly logger = new Logger(DailyRewardsService.name);

  constructor(
    @InjectModel(DailyStreakEntity.name)
    private readonly streakModel: Model<DailyStreakDocument>,
    @Inject(GAME_CONFIG) private readonly config: GameConfig,
  ) {}

  private get rewards(): DailyStreakReward[] {
    return this.config.dailyRewards ?? [];
  }

  // ─── Get Streak Info ───

  async getStreak(userId: string): Promise<StreakInfo> {
    const streak = await this.getOrCreateStreak(userId);
    this.refreshStreakState(streak);

    const todayDay = streak.claimedToday
      ? streak.currentStreak
      : streak.currentStreak + 1;

    const todayReward = this.getRewardForDay(todayDay);
    const nextReward = streak.claimedToday
      ? this.getRewardForDay(todayDay + 1)
      : todayReward;

    return {
      currentStreak: streak.currentStreak,
      claimedToday: streak.claimedToday,
      todayReward: streak.claimedToday ? null : todayReward,
      nextReward,
      allRewards: this.rewards,
    };
  }

  // ─── Claim Reward ───

  async claimReward(userId: string): Promise<ClaimResult> {
    const streak = await this.getOrCreateStreak(userId);
    this.refreshStreakState(streak);

    if (streak.claimedToday) {
      throw new BadRequestException('Daily reward already claimed today');
    }

    // Increment streak
    streak.currentStreak += 1;
    streak.lastClaimDate = this.getTodayStart();
    streak.claimedToday = true;

    await streak.save();

    const reward = this.getRewardForDay(streak.currentStreak);
    if (!reward) {
      throw new BadRequestException('No reward configured for this streak day');
    }

    this.logger.log(
      `User ${userId} claimed day ${streak.currentStreak} reward`,
    );

    return {
      reward,
      newStreak: streak.currentStreak,
    };
  }

  // ─── Internal Helpers ───

  private async getOrCreateStreak(
    userId: string,
  ): Promise<DailyStreakDocument> {
    let streak = await this.streakModel.findOne({ userId });

    if (!streak) {
      streak = await this.streakModel.create({
        userId,
        currentStreak: 0,
        lastClaimDate: null,
        claimedToday: false,
      });
    }

    return streak;
  }

  /**
   * Refresh streak state based on the current date.
   * Resets claimedToday if a new day has started.
   * Resets streak entirely if more than one day was missed.
   */
  private refreshStreakState(streak: DailyStreakDocument): void {
    const today = this.getTodayStart();

    if (!streak.lastClaimDate) {
      // Never claimed before
      streak.claimedToday = false;
      return;
    }

    const lastClaim = new Date(streak.lastClaimDate);
    const lastClaimDay = this.getDayStart(lastClaim);
    const diffDays = Math.floor(
      (today.getTime() - lastClaimDay.getTime()) / (1000 * 60 * 60 * 24),
    );

    if (diffDays === 0) {
      // Same day - already claimed
      streak.claimedToday = true;
    } else if (diffDays === 1) {
      // Next day - streak continues
      streak.claimedToday = false;
    } else {
      // Missed a day - reset streak
      streak.currentStreak = 0;
      streak.claimedToday = false;
    }
  }

  private getRewardForDay(day: number): DailyStreakReward | null {
    if (this.rewards.length === 0) return null;

    // Find exact day match first
    const exact = this.rewards.find((r) => r.day === day);
    if (exact) return exact;

    // Wrap around: use modulo to cycle through rewards
    const wrappedDay = ((day - 1) % this.rewards.length) + 1;
    return this.rewards.find((r) => r.day === wrappedDay) ?? this.rewards[0];
  }

  private getTodayStart(): Date {
    const now = new Date();
    return this.getDayStart(now);
  }

  private getDayStart(date: Date): Date {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
  }
}
