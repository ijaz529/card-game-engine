import {
  StatDefinition,
  CategoryDefinition,
  MetadataField,
} from '../types/card';
import { FormatDefinition, CpuDifficulty } from '../types/match';
import { PackDefinition, CoinBundle } from '../types/economy';
import {
  DivisionDefinition,
  AchievementDefinition,
  DailyStreakReward,
} from '../types/progression';
import { TournamentConfig } from '../types/tournament';
import { WagerConfig } from '../types/wager';
import { FantasyConfig } from '../types/fantasy';

// ─── Theme Config ───

export interface ThemeConfig {
  /** Primary brand color */
  primary: string;
  /** Secondary brand color */
  secondary: string;
  /** Accent color for highlights */
  accent: string;
  /** App background color */
  background: string;
  /** Surface/card background color */
  surface: string;
  /** Card component background */
  cardBackground: string;
  /** Text colors */
  text?: {
    primary?: string;
    secondary?: string;
    inverse?: string;
  };
  /** Status colors */
  status?: {
    success?: string;
    error?: string;
    warning?: string;
    info?: string;
  };
  /** Custom fonts */
  fonts?: {
    heading?: string;
    body?: string;
    mono?: string;
  };
}

// ─── Card Config ───

export interface CardConfig {
  /** All stat definitions for cards in this game */
  stats: StatDefinition[];
  /** Card categories (optional — for category-based games like cricket) */
  categories?: CategoryDefinition[];
  /** Star rating range */
  starRating: {
    min: number;
    max: number;
  };
  /** Stat groupings (e.g., ['batting', 'bowling', 'fielding']) */
  groupings?: string[];
  /** Fields shown on the card face */
  displayFields: string[];
  /** Metadata fields on each card (era, team, nationality, etc.) */
  metadataFields: MetadataField[];
}

// ─── Dealing Config ───

export interface DealingConfig {
  /** How cards are dealt to players */
  mode: 'random' | 'category-balanced';
  /** Category distribution (only for category-balanced mode) */
  categoryDistribution?: Record<string, number>;
  /** Minimum star rating for dealt cards (arcade mode) */
  minStarRating?: number;
}

// ─── Match Config ───

export interface MatchConfig {
  /** Deck size — fixed number or configurable range */
  deckSize: number | {
    min: number;
    max: number;
    step: number;
    default: number;
  };
  /** Supported player counts */
  playerCounts: number[];
  /** Match format definitions */
  formats: FormatDefinition[];
  /** Turn timer duration (seconds) */
  turnTimerSeconds: number;
  /** Reconnection window (seconds) */
  reconnectWindowSeconds: number;
  /** Matchmaking queue timeout (seconds) */
  matchmakingTimeoutSeconds: number;
  /** Card dealing configuration */
  dealing: DealingConfig;
  /** CPU difficulty levels */
  cpuDifficulties: CpuDifficulty[];
  /** CPU match preserve time for resume (seconds) */
  cpuPreserveSeconds?: number;
  /** Game invite expiry (seconds) */
  inviteExpirySeconds?: number;
  /**
   * Min delay (ms) before the CPU's stat call resolves. The arcade
   * screen randomises between this and `cpuThinkingMaxMs` so each round
   * feels less mechanical (wrestle-cards pacing: 4000–7000ms).
   */
  cpuThinkingMs?: number;
  /** Max delay (ms) for CPU thinking. See `cpuThinkingMs`. */
  cpuThinkingMaxMs?: number;
  /**
   * Auto-advance the round-result overlay after this many ms. Player can
   * tap the button to skip. Default 5000ms (wrestle-cards uses 4000ms).
   */
  roundResultAutoAdvanceMs?: number;
  /** Threshold (s) below which the turn timer pulses red. Default 5. */
  turnTimerUrgentThreshold?: number;
}

// ─── Economy Config ───

export interface EconomyConfig {
  /** Currency definition */
  currency: {
    name: string;
    icon: string;
    /** Plural name (e.g., 'Coins') */
    plural?: string;
  };
  /** Starting balance for new UT accounts */
  starterBalance: number;
  /** Rewards per match type and result */
  matchRewards: Record<string, {
    win: number;
    loss: number;
    draw: number;
  }>;
  /** Quick-sell values by star rating */
  quickSellValues: Record<number, number>;
  /** Marketplace tax rate (0-1, e.g., 0.05 = 5%) */
  marketplaceTax: number;
  /** System listing price ranges by star rating */
  systemListingPrices?: Record<number, { min: number; max: number }>;
}

// ─── Progression Config ───

export interface ProgressionConfig {
  /** XP required per level */
  xpPerLevel: number;
  /** Division definitions */
  divisions?: DivisionDefinition[];
  /** Matches per season */
  seasonLength?: number;
  /** Season auto-expiry (days) */
  seasonExpiryDays?: number;
  /** Trophy calculation weights */
  trophyWeights?: {
    win: number;
    loss: number;
    divisionBonus: number;
  };
  /** XP bonuses */
  xpBonuses?: {
    winStreak?: number;
    dominantWin?: number;
    quickWin?: number;
  };
}

// ─── Squad Config (for Ultimate Team) ───

export interface SquadConfig {
  /** Squad size */
  size: number;
  /** Minimum composition requirements by category */
  composition?: Record<string, number>;
  /** Starter pack card count */
  starterPackSize: number;
  /** How many of starter pack are fixed (rest randomized) */
  starterPackFixed?: number;
}

// ─── Feature Flags ───

export interface FeatureFlags {
  /** Core stat-comparison gameplay */
  arcade: boolean;
  /** Card collection browsing */
  collection: boolean;
  /** Ultimate Team mode (club, squad, UT matches) */
  ultimateTeam: boolean;
  /** Marketplace (auctions, buy-now, system listings) */
  marketplace: boolean;
  /** Card packs */
  packs: boolean;
  /** Tournament brackets */
  tournaments: boolean;
  /** XP, levels, seasons, divisions */
  progression: boolean;
  /** Achievement tracking */
  achievements: boolean;
  /** Daily login rewards */
  dailyRewards: boolean;
  /** Coin & card wagering */
  wagers: boolean;
  /** Friends system */
  social: boolean;
  /** In-app purchases */
  iap: boolean;
  /** Push notifications */
  notifications: boolean;
  /** Fantasy sports mode */
  fantasy: boolean;
  /** Multi-player (>2 players) */
  multiPlayer: boolean;
  /** Leaderboards */
  leaderboards: boolean;
}

// ─── Social Auth Config ───

export interface AuthConfig {
  /** Enable email/password auth */
  emailAuth: boolean;
  /** Enable Apple Sign-In */
  appleAuth: boolean;
  /** Enable Google Sign-In */
  googleAuth: boolean;
  /** Enable guest accounts */
  guestAuth: boolean;
  /** Account deletion grace period (days) */
  deletionGraceDays?: number;
}

// ─── Notification Config ───

export interface NotificationConfig {
  /** FCM server key */
  fcmConfig?: Record<string, string>;
  /** Which events trigger notifications */
  events: {
    friendRequest?: boolean;
    gameInvite?: boolean;
    tournamentMatch?: boolean;
    matchResult?: boolean;
    dailyReminder?: boolean;
  };
}

// ─── THE GAME CONFIG ───

export interface GameConfig {
  /** Game identity */
  game: {
    /** Unique game identifier */
    id: string;
    /** Display name */
    name: string;
    /** Tagline */
    tagline: string;
    /** Sport/theme */
    sport: string;
    /** App store bundle ID (iOS) */
    bundleId?: string;
    /** App store package name (Android) */
    packageName?: string;
    /** Deep link scheme */
    deepLinkScheme?: string;
  };

  /** Visual theme */
  theme: ThemeConfig;

  /** Card schema */
  cards: CardConfig;

  /** Match rules */
  match: MatchConfig;

  /** Feature flags — which modules to enable */
  features: FeatureFlags;

  /** Authentication config */
  auth: AuthConfig;

  /** Economy config (required if ultimateTeam, marketplace, or packs enabled) */
  economy?: EconomyConfig;

  /** Pack definitions (required if packs enabled) */
  packs?: PackDefinition[];

  /** Progression config (required if progression enabled) */
  progression?: ProgressionConfig;

  /** Squad config (required if ultimateTeam enabled) */
  squad?: SquadConfig;

  /** Tournament config (required if tournaments enabled) */
  tournaments?: TournamentConfig;

  /** Achievement definitions (required if achievements enabled) */
  achievements?: AchievementDefinition[];

  /** Daily streak rewards (required if dailyRewards enabled) */
  dailyRewards?: DailyStreakReward[];

  /** Wager config (required if wagers enabled) */
  wagers?: WagerConfig;

  /** IAP coin bundles (required if iap enabled) */
  coinBundles?: CoinBundle[];

  /** Notification config (required if notifications enabled) */
  notifications?: NotificationConfig;

  /** Fantasy config (required if fantasy enabled) */
  fantasy?: FantasyConfig;
}

// ─── Default Values ───

export const DEFAULT_MATCH_CONFIG: Partial<MatchConfig> = {
  turnTimerSeconds: 30,
  reconnectWindowSeconds: 30,
  matchmakingTimeoutSeconds: 60,
  cpuPreserveSeconds: 600,
  inviteExpirySeconds: 120,
};

export const DEFAULT_ECONOMY_CONFIG: Partial<EconomyConfig> = {
  starterBalance: 1000,
  marketplaceTax: 0.05,
};

export const DEFAULT_PROGRESSION_CONFIG: Partial<ProgressionConfig> = {
  xpPerLevel: 1000,
  seasonLength: 10,
  seasonExpiryDays: 7,
};
