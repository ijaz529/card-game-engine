// ─── Fantasy Contest ───

export type ContestStatus = 'upcoming' | 'open' | 'locked' | 'live' | 'completed' | 'settled';

export interface FantasyContest {
  id: string;
  /** External match/event identifier */
  externalEventId: string;
  /** Event title (e.g., 'MI vs CSK') */
  title: string;
  /** Event description */
  description?: string;
  /** Entry fee in game currency */
  entryFee: number;
  /** Total prize pool */
  prizePool: number;
  /** Maximum entries allowed */
  maxEntries: number;
  /** Current entry count */
  entryCount: number;
  /** Contest status */
  status: ContestStatus;
  /** When entries lock */
  lockTime: Date;
  /** Event start time */
  eventStartTime: Date;
  createdAt: Date;
}

// ─── Fantasy Entry ───

export interface FantasyEntry {
  id: string;
  /** Contest ID */
  contestId: string;
  /** User ID */
  userId: string;
  /** Selected player/entity IDs */
  selections: FantasySelection[];
  /** Captain ID (multiplied points) */
  captainId?: string;
  /** Vice-captain ID (multiplied points) */
  viceCaptainId?: string;
  /** Total points scored */
  totalPoints: number;
  /** Current rank */
  rank?: number;
  /** Prize won */
  prizeWon?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface FantasySelection {
  /** Player/entity ID */
  entityId: string;
  /** Entity name */
  name: string;
  /** Entity category/position */
  position: string;
  /** Credit cost */
  credits: number;
  /** Points scored */
  points: number;
}

// ─── Fantasy Config ───

export interface FantasyConfig {
  /** External API provider */
  apiProvider: string;
  /** API configuration */
  apiConfig: Record<string, any>;
  /** Team size */
  teamSize: number;
  /** Total credit budget */
  creditBudget: number;
  /** Captain point multiplier */
  captainMultiplier: number;
  /** Vice-captain point multiplier */
  viceCaptainMultiplier: number;
  /** Position/category requirements */
  positionRequirements: Record<string, { min: number; max: number }>;
  /** Max selections from same team */
  maxPerTeam: number;
  /** Winner threshold (e.g., 0.5 = top 50%) */
  winnerThreshold: number;
  /** Live points refresh interval (seconds) */
  pointsRefreshInterval: number;
}
