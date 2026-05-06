// ─── Tournament ───

export type TournamentStatus = 'queuing' | 'in_progress' | 'completed';
export type TournamentRound = 'quarter_final' | 'semi_final' | 'final';

export interface TournamentSlot {
  /** Player ID or CPU ID */
  playerId: string;
  /** Player username */
  username: string;
  /** Whether this is a CPU player */
  isCpu: boolean;
  /** Seed position */
  seed: number;
}

export interface TournamentMatch {
  /** Round */
  round: TournamentRound;
  /** Match index within the round */
  matchIndex: number;
  /** Player 1 slot */
  player1: TournamentSlot | null;
  /** Player 2 slot */
  player2: TournamentSlot | null;
  /** Match ID (reference to game match) */
  matchId?: string;
  /** Winner ID */
  winnerId?: string;
  /** Whether this match is complete */
  completed: boolean;
}

export interface Tournament {
  id: string;
  /** Tournament status */
  status: TournamentStatus;
  /** Tournament size (e.g., 8) */
  size: number;
  /** All slots */
  slots: TournamentSlot[];
  /** All matches in the bracket */
  matches: TournamentMatch[];
  /** Prize structure */
  prizes: TournamentPrize[];
  /** When tournament started */
  startedAt: Date;
  /** When tournament completed */
  completedAt?: Date;
}

export interface TournamentPrize {
  /** Placement (1st, 2nd, 3rd, etc.) */
  placement: number;
  /** Coin reward */
  coins: number;
  /** Trophy reward */
  trophies?: number;
  /** Pack reward key */
  pack?: string;
}

// ─── Tournament Config ───

export interface TournamentConfig {
  /** Number of players per tournament */
  size: number;
  /** Queue timeout before filling with CPUs (seconds) */
  queueTimeout: number;
  /** Max time per match (seconds) */
  matchTimeLimit: number;
  /** Prize structure by placement */
  prizes: TournamentPrize[];
}
