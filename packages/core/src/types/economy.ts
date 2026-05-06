// ─── Transaction Types ───

export type TransactionType =
  | 'match_reward'
  | 'pack_purchase'
  | 'market_purchase'
  | 'market_sale'
  | 'market_tax'
  | 'wager_escrow'
  | 'wager_payout'
  | 'wager_refund'
  | 'daily_reward'
  | 'achievement_reward'
  | 'tournament_entry'
  | 'tournament_prize'
  | 'fantasy_entry'
  | 'fantasy_prize'
  | 'iap_purchase'
  | 'iap_refund'
  | 'quick_sell'
  | 'admin_adjustment';

export interface Transaction {
  id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  balanceAfter: number;
  description: string;
  metadata?: Record<string, any>;
  createdAt: Date;
}

// ─── Marketplace Listing ───

export type ListingStatus = 'active' | 'sold' | 'expired' | 'cancelled';

export interface Listing {
  id: string;
  /** Seller user ID (null for system listings) */
  sellerId: string | null;
  /** Whether this is a system-generated listing */
  isSystem: boolean;
  /** Card being sold */
  cardId: string;
  /** Owned card reference (null for system) */
  ownedCardId?: string;
  /** Starting bid price */
  startBid: number;
  /** Current highest bid */
  currentBid: number;
  /** Current highest bidder */
  currentBidderId?: string;
  /** Buy-now price (optional for auctions) */
  buyNowPrice?: number;
  /** Listing status */
  status: ListingStatus;
  /** Bid history */
  bidHistory: BidEntry[];
  /** When listing expires */
  expiresAt?: Date;
  createdAt: Date;
}

export interface BidEntry {
  bidderId: string;
  amount: number;
  timestamp: Date;
}

// ─── Pack System ───

export interface PackDefinition {
  /** Unique key (e.g., 'bronze', 'silver', 'gold', 'premium') */
  key: string;
  /** Display name */
  name: string;
  /** Description */
  description: string;
  /** Cost in game currency */
  cost: number;
  /** Number of cards in the pack */
  cardCount: number;
  /** Minimum guaranteed star ratings */
  guarantees: PackGuarantee[];
  /** Icon/image identifier */
  icon: string;
  /** Rarity tier for sorting/display */
  tier: number;
}

export interface PackGuarantee {
  /** Minimum star rating */
  minStars: number;
  /** Number of cards guaranteed at this level */
  count: number;
}

// ─── IAP Bundles ───

export interface CoinBundle {
  /** Product ID (matches app store product) */
  productId: string;
  /** Display name */
  name: string;
  /** Coins awarded */
  coins: number;
  /** Bonus percentage (e.g., 10 for "+10%") */
  bonusPercent?: number;
  /** Icon */
  icon: string;
}
