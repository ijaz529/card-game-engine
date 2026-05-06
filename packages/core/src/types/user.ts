// ─── Auth User (returned on login) ───

export interface AuthUser {
  id: string;
  email?: string;
  username: string;
  avatarId?: string;
  isGuest: boolean;
  /** Game-specific metadata (level, division, coins, etc.) */
  gameData: Record<string, any>;
  createdAt: Date;
}

// ─── User Stats ───

export interface UserStats {
  totalMatches: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  currentStreak: number;
  bestStreak: number;
}

// ─── User Profile (public-facing) ───

export interface UserProfile {
  id: string;
  username: string;
  avatarId?: string;
  /** Current level (derived from XP) */
  level: number;
  /** Current XP */
  xp: number;
  /** Stats */
  stats: UserStats;
  /** Division (if progression enabled) */
  division?: number;
  /** Trophy count (if progression enabled) */
  trophies?: number;
  /** Featured card ID */
  featuredCardId?: string;
  /** When the user joined */
  joinedAt: Date;
}

// ─── Leaderboard Entry ───

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatarId?: string;
  level: number;
  /** Primary ranking metric (trophies, XP, wins, etc.) */
  score: number;
  /** Secondary stats for display */
  stats: UserStats;
}
