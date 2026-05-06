// ─── Season ───

export interface Season {
  id: string;
  userId: string;
  /** Season number (1-indexed) */
  seasonNumber: number;
  /** Division at start of season */
  startDivision: number;
  /** Division at end of season */
  endDivision?: number;
  /** Matches played this season */
  matchesPlayed: number;
  /** Wins this season */
  wins: number;
  /** Losses this season */
  losses: number;
  /** XP earned this season */
  xpEarned: number;
  /** Trophies earned this season */
  trophiesEarned: number;
  /** Whether the season is complete */
  completed: boolean;
  /** When season started */
  startedAt: Date;
  /** When season completed */
  completedAt?: Date;
  /** When season expires (auto-complete) */
  expiresAt: Date;
}

// ─── Division ───

export interface DivisionDefinition {
  /** Division number (1 = highest) */
  level: number;
  /** Display name (e.g., 'Division 1', 'Elite', 'Bronze') */
  name: string;
  /** Icon/badge identifier */
  icon: string;
  /** Color for display */
  color: string;
  /** Trophies needed to promote */
  promotionThreshold: number;
  /** Trophies below which you relegate */
  relegationThreshold: number;
}

// ─── Achievement ───

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'platinum';

export interface AchievementDefinition {
  /** Unique key */
  key: string;
  /** Display name */
  name: string;
  /** Description */
  description: string;
  /** Icon */
  icon: string;
  /** Tiers with targets and rewards */
  tiers: AchievementTierDefinition[];
}

export interface AchievementTierDefinition {
  tier: AchievementTier;
  /** Target value to reach */
  target: number;
  /** Coin reward */
  coinReward: number;
  /** Optional pack reward key */
  packReward?: string;
  /** XP reward */
  xpReward?: number;
}

export interface AchievementProgress {
  id: string;
  userId: string;
  achievementKey: string;
  /** Current progress value */
  currentValue: number;
  /** Highest tier claimed */
  claimedTier?: AchievementTier;
  /** When last updated */
  updatedAt: Date;
}

// ─── Daily Streak ───

export interface DailyStreakReward {
  /** Day number (1-indexed) */
  day: number;
  /** Coin reward */
  coins?: number;
  /** Pack reward key */
  pack?: string;
  /** XP reward */
  xp?: number;
  /** Description */
  description: string;
}

export interface DailyStreak {
  id: string;
  userId: string;
  /** Current streak count */
  currentStreak: number;
  /** Last claim date */
  lastClaimDate: Date;
  /** Whether today's reward has been claimed */
  claimedToday: boolean;
}
