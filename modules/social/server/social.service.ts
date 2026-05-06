import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GameConfig, Friend, FriendRequestStatus, GameInvite } from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';
import { FriendshipEntity, FriendshipDocument } from './schemas/friendship.schema';

@Injectable()
export class SocialService {
  private readonly logger = new Logger(SocialService.name);

  /** Track online user IDs via socket connections */
  private readonly onlineUsers = new Set<string>();

  /** Active game invites keyed by code */
  private readonly invites = new Map<string, GameInvite>();

  constructor(
    @InjectModel(FriendshipEntity.name)
    private readonly friendshipModel: Model<FriendshipDocument>,
    @Inject(GAME_CONFIG) private readonly config: GameConfig,
  ) {}

  // ─── Online Status ───

  setOnline(userId: string): void {
    this.onlineUsers.add(userId);
  }

  setOffline(userId: string): void {
    this.onlineUsers.delete(userId);
  }

  isOnline(userId: string): boolean {
    return this.onlineUsers.has(userId);
  }

  // ─── Friend Requests ───

  async sendFriendRequest(
    fromUserId: string,
    fromUsername: string,
    toUserId: string,
    toUsername: string,
  ): Promise<FriendshipDocument> {
    if (fromUserId === toUserId) {
      throw new BadRequestException('Cannot send friend request to yourself');
    }

    // Order IDs for consistent compound index
    const [user1Id, user2Id] = [fromUserId, toUserId].sort();

    // Check for existing friendship
    const existing = await this.friendshipModel.findOne({ user1Id, user2Id });

    if (existing) {
      if (existing.status === 'accepted') {
        throw new ConflictException('Already friends');
      }
      if (existing.status === 'pending') {
        throw new ConflictException('Friend request already pending');
      }
      // If declined or cancelled, allow re-request
      existing.status = 'pending';
      existing.initiatedBy = fromUserId;
      existing.respondedAt = null;
      await existing.save();
      return existing as FriendshipDocument;
    }

    const friendship = await this.friendshipModel.create({
      user1Id,
      user2Id,
      status: 'pending',
      initiatedBy: fromUserId,
      respondedAt: null,
    });

    this.logger.log(`Friend request: ${fromUsername} -> ${toUsername}`);
    return friendship as FriendshipDocument;
  }

  async acceptRequest(
    userId: string,
    requestId: string,
  ): Promise<FriendshipDocument> {
    const friendship = await this.friendshipModel.findById(requestId);
    if (!friendship) {
      throw new NotFoundException('Friend request not found');
    }

    // Only the recipient can accept
    if (friendship.initiatedBy === userId) {
      throw new BadRequestException('Cannot accept your own request');
    }

    // Verify this user is part of the friendship
    if (friendship.user1Id !== userId && friendship.user2Id !== userId) {
      throw new BadRequestException('You are not part of this friend request');
    }

    if (friendship.status !== 'pending') {
      throw new BadRequestException(`Request is already ${friendship.status}`);
    }

    friendship.status = 'accepted';
    friendship.respondedAt = new Date();
    await friendship.save();

    this.logger.log(`Friend request accepted: ${requestId}`);
    return friendship as FriendshipDocument;
  }

  async declineRequest(
    userId: string,
    requestId: string,
  ): Promise<FriendshipDocument> {
    const friendship = await this.friendshipModel.findById(requestId);
    if (!friendship) {
      throw new NotFoundException('Friend request not found');
    }

    if (friendship.initiatedBy === userId) {
      throw new BadRequestException('Cannot decline your own request');
    }

    if (friendship.user1Id !== userId && friendship.user2Id !== userId) {
      throw new BadRequestException('You are not part of this friend request');
    }

    if (friendship.status !== 'pending') {
      throw new BadRequestException(`Request is already ${friendship.status}`);
    }

    friendship.status = 'declined';
    friendship.respondedAt = new Date();
    await friendship.save();

    return friendship as FriendshipDocument;
  }

  async cancelRequest(
    userId: string,
    requestId: string,
  ): Promise<FriendshipDocument> {
    const friendship = await this.friendshipModel.findById(requestId);
    if (!friendship) {
      throw new NotFoundException('Friend request not found');
    }

    // Only the sender can cancel
    if (friendship.initiatedBy !== userId) {
      throw new BadRequestException('Only the sender can cancel a request');
    }

    if (friendship.status !== 'pending') {
      throw new BadRequestException(`Request is already ${friendship.status}`);
    }

    friendship.status = 'cancelled';
    friendship.respondedAt = new Date();
    await friendship.save();

    return friendship as FriendshipDocument;
  }

  // ─── Friends List ───

  async getFriends(userId: string): Promise<Friend[]> {
    const friendships = await this.friendshipModel
      .find({
        $or: [{ user1Id: userId }, { user2Id: userId }],
        status: 'accepted',
      })
      .lean();

    // In a full implementation, we'd join with the user collection.
    // Here we return the friend user IDs with online status.
    return friendships.map((f) => {
      const friendId = f.user1Id === userId ? f.user2Id : f.user1Id;
      return {
        userId: friendId,
        username: friendId, // Resolved by the gateway or a user lookup
        level: 0,
        isOnline: this.isOnline(friendId),
        friendsSince: f.respondedAt ?? f.createdAt,
      };
    });
  }

  async getPendingRequests(
    userId: string,
  ): Promise<FriendshipDocument[]> {
    return this.friendshipModel
      .find({
        $or: [{ user1Id: userId }, { user2Id: userId }],
        status: 'pending',
        initiatedBy: { $ne: userId }, // Only incoming requests
      })
      .sort({ createdAt: -1 })
      .lean() as any;
  }

  async removeFriend(
    userId: string,
    friendId: string,
  ): Promise<void> {
    const [user1Id, user2Id] = [userId, friendId].sort();
    const result = await this.friendshipModel.deleteOne({
      user1Id,
      user2Id,
      status: 'accepted',
    });

    if (result.deletedCount === 0) {
      throw new NotFoundException('Friendship not found');
    }

    this.logger.log(`Friendship removed: ${userId} <-> ${friendId}`);
  }

  // ─── Game Invites ───

  createGameInvite(
    userId: string,
    username: string,
    formatKey: string,
    deckSize: number,
  ): GameInvite {
    const code = this.generateInviteCode();
    const expirySeconds = this.config.match.inviteExpirySeconds ?? 120;

    const invite: GameInvite = {
      code,
      hostId: userId,
      hostUsername: username,
      formatKey,
      deckSize,
      expiresAt: new Date(Date.now() + expirySeconds * 1000),
      used: false,
    };

    this.invites.set(code, invite);

    // Auto-expire
    setTimeout(() => {
      const stored = this.invites.get(code);
      if (stored && !stored.used) {
        this.invites.delete(code);
      }
    }, expirySeconds * 1000);

    this.logger.log(`Game invite created: ${code} by ${username}`);
    return invite;
  }

  joinGameInvite(userId: string, code: string): GameInvite {
    const invite = this.invites.get(code);
    if (!invite) {
      throw new NotFoundException('Invite not found or expired');
    }

    if (invite.used) {
      throw new BadRequestException('Invite has already been used');
    }

    if (new Date() > invite.expiresAt) {
      this.invites.delete(code);
      throw new BadRequestException('Invite has expired');
    }

    if (invite.hostId === userId) {
      throw new BadRequestException('Cannot join your own invite');
    }

    invite.used = true;
    this.invites.delete(code);

    this.logger.log(`Game invite joined: ${code} by ${userId}`);
    return invite;
  }

  // ─── Utilities ───

  private generateInviteCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code: string;
    do {
      code = Array.from(
        { length: 6 },
        () => chars[Math.floor(Math.random() * chars.length)],
      ).join('');
    } while (this.invites.has(code));
    return code;
  }
}
