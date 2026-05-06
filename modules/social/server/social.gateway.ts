import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { UseGuards, Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { WsAuthGuard } from '@card-game/server';
import { SocialService } from './social.service';

interface FriendRequestPayload {
  toUserId: string;
  toUsername: string;
}

interface GameInvitePayload {
  formatKey: string;
  deckSize: number;
}

interface JoinInvitePayload {
  code: string;
}

@WebSocketGateway({ namespace: '/social' })
@UseGuards(WsAuthGuard)
export class SocialGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  private server!: Server;

  private readonly logger = new Logger(SocialGateway.name);

  /** Map userId -> socketId for direct messaging */
  private readonly userSockets = new Map<string, string>();

  constructor(private readonly socialService: SocialService) {}

  handleConnection(client: Socket): void {
    const user = client.data.user;
    if (user) {
      const userId = user.sub || user.id;
      this.userSockets.set(userId, client.id);
      this.socialService.setOnline(userId);
      this.logger.log(`User online: ${userId}`);
    }
  }

  handleDisconnect(client: Socket): void {
    const user = client.data.user;
    if (user) {
      const userId = user.sub || user.id;
      this.userSockets.delete(userId);
      this.socialService.setOffline(userId);
      this.logger.log(`User offline: ${userId}`);
    }
  }

  @SubscribeMessage('social:friendRequest')
  async handleFriendRequest(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: FriendRequestPayload,
  ): Promise<void> {
    const user = client.data.user;
    const userId = user.sub || user.id;

    try {
      const friendship = await this.socialService.sendFriendRequest(
        userId,
        user.username,
        payload.toUserId,
        payload.toUsername,
      );

      // Notify recipient in real-time
      const recipientSocketId = this.userSockets.get(payload.toUserId);
      if (recipientSocketId) {
        this.server.to(recipientSocketId).emit('social:friendRequest', {
          requestId: (friendship as any).id || (friendship as any)._id,
          fromUserId: userId,
          fromUsername: user.username,
        });
      }

      client.emit('social:friendRequestSent', { success: true });
    } catch (error: any) {
      client.emit('social:error', { message: error.message });
    }
  }

  @SubscribeMessage('social:acceptRequest')
  async handleAcceptRequest(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { requestId: string },
  ): Promise<void> {
    const user = client.data.user;
    const userId = user.sub || user.id;

    try {
      const friendship = await this.socialService.acceptRequest(
        userId,
        payload.requestId,
      );

      // Notify the original sender
      const senderId = friendship.initiatedBy;
      const senderSocketId = this.userSockets.get(senderId);
      if (senderSocketId) {
        this.server.to(senderSocketId).emit('social:friendRequestAccepted', {
          userId,
          username: user.username,
        });
      }

      client.emit('social:requestAccepted', { success: true });
    } catch (error: any) {
      client.emit('social:error', { message: error.message });
    }
  }

  @SubscribeMessage('social:gameInvite')
  handleGameInvite(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: GameInvitePayload,
  ): void {
    const user = client.data.user;
    const userId = user.sub || user.id;

    const invite = this.socialService.createGameInvite(
      userId,
      user.username,
      payload.formatKey,
      payload.deckSize,
    );

    client.emit('social:gameInviteCreated', {
      code: invite.code,
      expiresAt: invite.expiresAt.toISOString(),
    });
  }

  @SubscribeMessage('social:joinInvite')
  handleJoinInvite(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: JoinInvitePayload,
  ): void {
    const user = client.data.user;
    const userId = user.sub || user.id;

    try {
      const invite = this.socialService.joinGameInvite(userId, payload.code);

      // Notify the host
      const hostSocketId = this.userSockets.get(invite.hostId);
      if (hostSocketId) {
        this.server.to(hostSocketId).emit('social:inviteJoined', {
          userId,
          username: user.username,
          formatKey: invite.formatKey,
          deckSize: invite.deckSize,
        });
      }

      client.emit('social:joinedInvite', {
        hostId: invite.hostId,
        hostUsername: invite.hostUsername,
        formatKey: invite.formatKey,
        deckSize: invite.deckSize,
      });
    } catch (error: any) {
      client.emit('social:error', { message: error.message });
    }
  }
}
