// ─── Friend System ───

export type FriendRequestStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';

export interface FriendRequest {
  id: string;
  /** Who sent the request */
  fromUserId: string;
  fromUsername: string;
  /** Who received the request */
  toUserId: string;
  toUsername: string;
  /** Current status */
  status: FriendRequestStatus;
  createdAt: Date;
  respondedAt?: Date;
}

export interface Friend {
  userId: string;
  username: string;
  avatarId?: string;
  level: number;
  /** Whether the friend is currently online */
  isOnline: boolean;
  /** When the friendship was established */
  friendsSince: Date;
}

// ─── Game Invites ───

export interface GameInvite {
  /** Invite code (e.g., 'ABC123') */
  code: string;
  /** Host user ID */
  hostId: string;
  /** Host username */
  hostUsername: string;
  /** Match format key */
  formatKey: string;
  /** Deck size */
  deckSize: number;
  /** When the invite expires */
  expiresAt: Date;
  /** Whether the invite has been used */
  used: boolean;
}
