import { Card } from './card';

// ─── Match Enums ───

export type MatchType = 'online' | 'cpu' | 'friend' | 'local';

export type MatchStatus =
  | 'created'
  | 'dealing'
  | 'in_progress'
  | 'completed'
  | 'forfeited'
  | 'abandoned';

export type TurnPhase = 'stat_call' | 'resolution' | 'completed';

// ─── Format Definition ───

export interface FormatDefinition {
  /** Unique key (e.g., '1v1', 'triple_threat', 'test', 'odi') */
  key: string;
  /** Display label */
  label: string;
  /** Number of players for this format (for multi-player formats) */
  playerCount?: number;
  /** Description */
  description?: string;
  /** Icon */
  icon?: string;
}

// ─── CPU Difficulty ───

export interface CpuDifficulty {
  /** Unique key */
  key: string;
  /** Display label */
  label: string;
  /** Probability of picking the optimal stat (0-1) */
  optimalWeight: number;
  /** Probability of picking the worst stat (0-1) */
  worstWeight: number;
  /** Probability of picking a random stat (0-1) — must sum to 1 with above */
  randomWeight: number;
  /** Icon or emoji */
  icon?: string;
}

// ─── Round & Participants ───

export interface RoundParticipant {
  /** Player or CPU ID */
  playerId: string;
  /** The card played this round */
  card: Card;
  /** The stat value for comparison */
  statValue: number;
}

export interface Round {
  /** Round number (1-indexed) */
  roundNumber: number;
  /** Who called the stat this round */
  callerId: string;
  /** Which stat was called */
  statCalled: string;
  /** All participants in this round */
  participants: RoundParticipant[];
  /** Winner of this round (null if clash/tie) */
  winnerId: string | null;
  /** Whether this round was a clash (tie) */
  isClash: boolean;
}

// ─── Player State (in-match) ───

export interface PlayerState {
  /** Player or CPU ID */
  playerId: string;
  /** Player's username */
  username: string;
  /** Current deck of cards */
  deck: Card[];
  /** Whether player has been eliminated (multi-player) */
  eliminated: boolean;
  /** Whether this is a CPU player */
  isCpu: boolean;
}

// ─── Active Match (in-memory game state) ───

export interface ActiveMatch {
  /** Match ID */
  matchId: string;
  /** Match type */
  type: MatchType;
  /** Current status */
  status: MatchStatus;
  /** Match format key */
  formatKey: string;
  /** Total players in this match */
  playerCount: number;
  /** Cards per player */
  deckSize: number;
  /** CPU difficulty (if applicable) */
  difficulty?: string;
  /** All players */
  players: PlayerState[];
  /** Current turn phase */
  phase: TurnPhase;
  /** Who is currently calling a stat */
  currentCallerId: string;
  /** Cards in the clash pool */
  clashPool: Card[];
  /** Current round number */
  roundNumber: number;
  /** All completed rounds */
  rounds: Round[];
  /** Match started at */
  startedAt: Date;
  /** Match completed at */
  completedAt?: Date;
}

// ─── Match Record (persisted to DB) ───

export interface MatchRecord {
  /** Database ID */
  id: string;
  /** Match type */
  type: MatchType;
  /** Final status */
  status: MatchStatus;
  /** Format key */
  formatKey: string;
  /** Player count */
  playerCount: number;
  /** Deck size used */
  deckSize: number;
  /** CPU difficulty if applicable */
  difficulty?: string;
  /** Player IDs (in order) */
  playerIds: string[];
  /** Who won the coin toss */
  coinTossWinnerId: string;
  /** Winner ID (null for draw) */
  winnerId?: string;
  /** Final card counts per player */
  playerCardCounts: number[];
  /** Placement order [1st, 2nd, 3rd, 4th] */
  placements: string[];
  /** All rounds played */
  rounds: Round[];
  /** Timestamps */
  startedAt: Date;
  completedAt?: Date;
  createdAt: Date;
  /** Serialized game state for CPU match resume */
  savedGameState?: string;
}

// ─── Match Rewards ───

export interface MatchRewards {
  /** XP earned */
  xp: number;
  /** Coins earned */
  coins: number;
  /** Additional reward data (upsets, clashes, etc.) */
  bonuses: Record<string, number>;
  /** Match duration in seconds */
  matchDuration: number;
}

// ─── Turn State (sent to client) ───

export interface TurnState {
  /** Current phase */
  phase: TurnPhase;
  /** Local player's identifier — used to identify "you" in lastRound.participants. */
  yourPlayerId: string;
  /** Whether it's this player's turn to call */
  isYourTurn: boolean;
  /** Player's remaining deck size */
  yourDeckSize: number;
  /** Player's top card (if phase is stat_call) */
  yourTopCard: Card | null;
  /** Opponent info (deck sizes, names, eliminated status) */
  opponents: OpponentInfo[];
  /** Cards in clash pool */
  clashPoolSize: number;
  /** Current round number */
  roundNumber: number;
  /** Last round result (if any) */
  lastRound: Round | null;
  /** Match format */
  formatKey: string;
  /** Total players */
  totalPlayers: number;
  /** Active (non-eliminated) players */
  activePlayers: number;
}

export interface OpponentInfo {
  playerId: string;
  username: string;
  deckSize: number;
  eliminated: boolean;
  isCpu: boolean;
  /** Opponent's top card (only shown during resolution) */
  topCard?: Card;
}
