// ─── Wager Types ───

export type WagerType = 'coins' | 'card';
export type EscrowStatus = 'pending' | 'active' | 'resolved' | 'refunded' | 'failed';

export interface Wager {
  id: string;
  /** Match ID this wager is for */
  matchId: string;
  /** Wager type */
  type: WagerType;
  /** Escrow status */
  status: EscrowStatus;
  /** Player entries */
  entries: WagerEntry[];
  /** Winner ID (set on resolution) */
  winnerId?: string;
  /** When resolved */
  resolvedAt?: Date;
  createdAt: Date;
}

export interface WagerEntry {
  /** Player ID */
  playerId: string;
  /** For coin wagers: amount wagered */
  coinAmount?: number;
  /** For card wagers: card being wagered */
  cardId?: string;
  /** Card star rating (for matching tolerance) */
  cardStarRating?: number;
}

// ─── Wager Config ───

export interface WagerConfig {
  /** Whether coin wagers are enabled */
  coinWagers: boolean;
  /** Whether card wagers are enabled */
  cardWagers: boolean;
  /** Coin wager tiers (e.g., [100, 250, 500, 1000]) */
  coinTiers?: number[];
  /** Star rating tolerance for card matching (e.g., 0.5) */
  cardStarTolerance?: number;
  /** Payout multiplier for coin wagers (e.g., 2 = winner gets 2x) */
  coinPayoutMultiplier?: number;
  /** Whether cross-level coin matching is enabled */
  crossLevelMatching?: boolean;
}
