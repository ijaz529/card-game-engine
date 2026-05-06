// ─── Stat Definitions ───

export type StatDirection = 'higher' | 'lower';

export interface StatDefinition {
  /** Unique key used in card data (e.g., 'runs', 'weight', 'koPct') */
  key: string;
  /** Display label (e.g., 'Runs', 'Weight', 'KO %') */
  label: string;
  /** Whether higher or lower value wins */
  direction: StatDirection;
  /** Optional grouping (e.g., 'batting', 'bowling') for category-based games */
  group?: string;
  /** Unit suffix for display (e.g., 'lbs', '%', '"') */
  unit?: string;
  /** Value type — determines how comparison works */
  valueType?: 'number' | 'height' | 'percentage';
  /** If true, stat is callable during gameplay. Defaults to true. */
  callable?: boolean;
}

// ─── Category Definitions ───

export interface CategoryDefinition {
  /** Unique key (e.g., 'batsman', 'heavyweight') */
  key: string;
  /** Display label */
  label: string;
  /** Emoji or icon identifier */
  icon: string;
  /** Which stat groups this category's cards have */
  statGroups?: string[];
}

// ─── Metadata Fields ───

export type MetadataFieldType = 'string' | 'number' | 'enum' | 'date' | 'boolean';

export interface MetadataField {
  /** Unique key (e.g., 'era', 'team', 'nationality') */
  key: string;
  /** Display label */
  label: string;
  /** Data type */
  type: MetadataFieldType;
  /** For enum type — possible values */
  values?: string[];
  /** Whether this field is filterable in collection/marketplace */
  filterable?: boolean;
  /** Icon for display */
  icon?: string;
}

// ─── Card Types ───

/**
 * Generic card type parameterized by stat shape.
 * TStats is a Record of stat key → value (e.g., { runs: 15000, average: 52.3 })
 */
export interface Card<TStats extends Record<string, number | string> = Record<string, number | string>> {
  /** Unique card identifier (e.g., 'virat-kohli', 'hulk-hogan') */
  cardId: string;
  /** Display name */
  name: string;
  /** Optional subtitle/nickname */
  nickname?: string;
  /** Card image URL */
  imageUrl: string;
  /** Thumbnail image URL */
  thumbnailUrl?: string;
  /** Star rating (e.g., 1-5) */
  starRating: number;
  /** Category key (e.g., 'batsman') — only if game uses categories */
  category?: string;
  /** All stat values */
  stats: TStats;
  /** Metadata values (era, team, etc.) */
  metadata: Record<string, string | number | boolean>;
}

// ─── Owned Card (for Ultimate Team) ───

export type AcquiredFrom = 'starter' | 'pack' | 'market' | 'wager' | 'reward' | 'trade';

export interface OwnedCard {
  /** Database ID */
  id: string;
  /** Reference to the card */
  cardId: string;
  /** Owner user ID */
  userId: string;
  /** How the card was acquired */
  acquiredFrom: AcquiredFrom;
  /** When the card was acquired */
  acquiredAt: Date;
  /** Whether the card can be traded/sold */
  tradeable: boolean;
  /** Whether the card is currently locked (in squad, wager, listing) */
  locked: boolean;
  /** Lock reason if locked */
  lockReason?: 'squad' | 'wager' | 'listing';
}
