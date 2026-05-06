import { OwnedCard, Card } from '@card-game/core';

// ─── Club ───

export interface Club {
  /** All owned cards */
  cards: OwnedCard[];
  /** Total card count */
  totalCards: number;
  /** Pagination info */
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

// ─── Squad ───

export interface SquadResponse {
  /** User ID */
  userId: string;
  /** Card IDs currently in the squad */
  cardIds: string[];
  /** Resolved card + owned card data */
  cards: (OwnedCard & { card: Card })[];
  /** Format key the squad is built for */
  formatKey: string;
  /** Overall squad rating */
  squadRating: number;
}

// ─── Onboarding ───

export interface UTOnboardingData {
  /** Country or metadata for starter pack generation */
  countryOrMetadata: Record<string, string | number | boolean>;
}

// ─── Squad Battles ───

export type SquadBattleDifficulty =
  | 'beginner'
  | 'amateur'
  | 'semi-pro'
  | 'professional'
  | 'world-class'
  | 'legendary';
