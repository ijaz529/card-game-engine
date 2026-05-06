import {
  Injectable,
  Inject,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  GameConfig,
  AchievementDefinition,
  AchievementTier,
  AchievementTierDefinition,
} from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';
import {
  AchievementProgressEntity,
  AchievementProgressDocument,
} from './schemas/achievement-progress.schema';

const TIER_ORDER: AchievementTier[] = ['bronze', 'silver', 'gold', 'platinum'];

/** Events that can trigger achievement progress */
export type AchievementEvent =
  | 'match_played'
  | 'match_won'
  | 'coins_earned'
  | 'cards_collected'
  | 'packs_opened'
  | 'tournament_won'
  | 'tournament_played'
  | 'friends_added'
  | 'daily_streak'
  | 'division_promoted';

/** Mapping from event to achievement keys that should be affected */
type EventAchievementMap = Record<string, AchievementEvent[]>;

interface ClaimResult {
  achievementKey: string;
  tier: AchievementTier;
  coinReward: number;
  packReward?: string;
  xpReward?: number;
}

@Injectable()
export class AchievementsService {
  private readonly logger = new Logger(AchievementsService.name);

  constructor(
    @InjectModel(AchievementProgressEntity.name)
    private readonly progressModel: Model<AchievementProgressDocument>,
    @Inject(GAME_CONFIG) private readonly config: GameConfig,
  ) {}

  private get definitions(): AchievementDefinition[] {
    return this.config.achievements ?? [];
  }

  // ─── Get Progress ───

  async getProgress(userId: string): Promise<{
    achievements: Array<{
      definition: AchievementDefinition;
      currentValue: number;
      claimedTier: AchievementTier | null;
      nextTier: AchievementTierDefinition | null;
    }>;
  }> {
    const allProgress = await this.progressModel.find({ userId }).lean();
    const progressMap = new Map(
      allProgress.map((p) => [p.achievementKey, p]),
    );

    const achievements = this.definitions.map((def) => {
      const progress = progressMap.get(def.key);
      const currentValue = progress?.currentValue ?? 0;
      const claimedTier = progress?.claimedTier ?? null;

      // Find next unclaimed tier
      const nextTier = this.getNextTier(def, claimedTier);

      return {
        definition: def,
        currentValue,
        claimedTier,
        nextTier,
      };
    });

    return { achievements };
  }

  // ─── Increment Progress ───

  async incrementProgress(
    userId: string,
    achievementKey: string,
    amount: number = 1,
  ): Promise<AchievementProgressDocument> {
    const definition = this.definitions.find((d) => d.key === achievementKey);
    if (!definition) {
      throw new BadRequestException(`Unknown achievement: ${achievementKey}`);
    }

    const progress = await this.progressModel.findOneAndUpdate(
      { userId, achievementKey },
      { $inc: { currentValue: amount } },
      { upsert: true, new: true },
    );

    return progress;
  }

  // ─── Claim Reward ───

  async claimReward(
    userId: string,
    achievementKey: string,
    tier: AchievementTier,
  ): Promise<ClaimResult> {
    const definition = this.definitions.find((d) => d.key === achievementKey);
    if (!definition) {
      throw new BadRequestException(`Unknown achievement: ${achievementKey}`);
    }

    const tierDef = definition.tiers.find((t) => t.tier === tier);
    if (!tierDef) {
      throw new BadRequestException(
        `Tier ${tier} not found for achievement ${achievementKey}`,
      );
    }

    const progress = await this.progressModel.findOne({
      userId,
      achievementKey,
    });

    if (!progress) {
      throw new BadRequestException('No progress found for this achievement');
    }

    // Check progress meets target
    if (progress.currentValue < tierDef.target) {
      throw new BadRequestException(
        `Progress ${progress.currentValue}/${tierDef.target} is not sufficient for ${tier} tier`,
      );
    }

    // Check tier order (can't skip tiers)
    const currentTierIndex = progress.claimedTier
      ? TIER_ORDER.indexOf(progress.claimedTier)
      : -1;
    const requestedTierIndex = TIER_ORDER.indexOf(tier);

    if (requestedTierIndex <= currentTierIndex) {
      throw new BadRequestException(`Tier ${tier} has already been claimed`);
    }

    if (requestedTierIndex > currentTierIndex + 1) {
      throw new BadRequestException(
        `Must claim ${TIER_ORDER[currentTierIndex + 1]} tier first`,
      );
    }

    // Update claimed tier
    progress.claimedTier = tier;
    await progress.save();

    this.logger.log(
      `User ${userId} claimed ${tier} tier for achievement ${achievementKey}`,
    );

    return {
      achievementKey,
      tier,
      coinReward: tierDef.coinReward,
      packReward: tierDef.packReward,
      xpReward: tierDef.xpReward,
    };
  }

  // ─── Event-Based Updates ───

  async checkAndUpdate(
    userId: string,
    event: AchievementEvent,
    amount: number = 1,
  ): Promise<string[]> {
    // Find all achievements that match this event type
    // Convention: achievement keys start with the event name
    // e.g., match_played -> 'match_played', 'match_played_100', etc.
    const affectedKeys: string[] = [];

    for (const def of this.definitions) {
      if (this.isAffectedByEvent(def.key, event)) {
        await this.incrementProgress(userId, def.key, amount);
        affectedKeys.push(def.key);
      }
    }

    return affectedKeys;
  }

  private isAffectedByEvent(
    achievementKey: string,
    event: AchievementEvent,
  ): boolean {
    // Match if the achievement key starts with the event name
    // This is a simple convention-based approach
    return achievementKey.startsWith(event);
  }

  // ─── Helpers ───

  private getNextTier(
    definition: AchievementDefinition,
    claimedTier: AchievementTier | null,
  ): AchievementTierDefinition | null {
    if (!claimedTier) {
      return definition.tiers[0] ?? null;
    }

    const currentIndex = TIER_ORDER.indexOf(claimedTier);
    const nextTierKey = TIER_ORDER[currentIndex + 1];
    if (!nextTierKey) return null;

    return definition.tiers.find((t) => t.tier === nextTierKey) ?? null;
  }
}
