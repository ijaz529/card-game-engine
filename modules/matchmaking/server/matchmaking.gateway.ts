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
import { MatchmakingService, MatchResult, FriendLobby } from './matchmaking.service';

interface SearchPayload {
  deckSize: number;
  formatKey: string;
  disabledCardIds?: string[];
}

interface FriendCreatePayload {
  deckSize: number;
  formatKey: string;
}

interface FriendJoinPayload {
  code: string;
}

interface LobbyReadyPayload {
  code: string;
}

@WebSocketGateway({ namespace: '/matchmaking' })
@UseGuards(WsAuthGuard)
export class MatchmakingGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  private server!: Server;

  private readonly logger = new Logger(MatchmakingGateway.name);

  constructor(private readonly matchmakingService: MatchmakingService) {
    // Wire up service callbacks
    this.matchmakingService.onMatchFound = (result: MatchResult) => {
      this.handleMatchFound(result);
    };

    this.matchmakingService.onTimeout = (socketId: string) => {
      this.server?.to(socketId).emit('matchmaking:timeout');
    };

    this.matchmakingService.onLobbyUpdate = (code: string, lobby: FriendLobby) => {
      this.broadcastLobbyUpdate(code, lobby);
    };

    this.matchmakingService.onLobbyStart = (lobby: FriendLobby) => {
      this.handleLobbyMatchStart(lobby);
    };
  }

  handleConnection(client: Socket): void {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Client disconnected: ${client.id}`);
    this.matchmakingService.removeFromQueue(client.id);
    this.matchmakingService.removePlayerFromLobby(client.id);
  }

  @SubscribeMessage('matchmaking:search')
  handleSearch(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: SearchPayload,
  ): void {
    const user = client.data.user;

    this.matchmakingService.addToQueue({
      socketId: client.id,
      userId: user.sub || user.id,
      username: user.username,
      deckSize: payload.deckSize,
      formatKey: payload.formatKey,
      disabledCardIds: payload.disabledCardIds ?? [],
      joinedAt: Date.now(),
    });

    client.emit('matchmaking:searching', {
      position: this.matchmakingService.getQueuePosition(client.id),
      queueSize: this.matchmakingService.getQueueSize(),
    });
  }

  @SubscribeMessage('matchmaking:cancel')
  handleCancel(@ConnectedSocket() client: Socket): void {
    const removed = this.matchmakingService.removeFromQueue(client.id);
    client.emit('matchmaking:cancelled', { removed });
  }

  @SubscribeMessage('matchmaking:friend:create')
  handleFriendCreate(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: FriendCreatePayload,
  ): void {
    const user = client.data.user;
    const code = this.matchmakingService.createLobby(
      client.id,
      user.sub || user.id,
      user.username,
      payload.deckSize,
      payload.formatKey,
    );

    // Join a socket.io room for this lobby
    client.join(`lobby:${code}`);

    const lobby = this.matchmakingService.getLobby(code)!;
    client.emit('matchmaking:friend:created', {
      code,
      lobby: this.serializeLobby(lobby),
    });
  }

  @SubscribeMessage('matchmaking:friend:join')
  handleFriendJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: FriendJoinPayload,
  ): void {
    const user = client.data.user;
    const lobby = this.matchmakingService.joinLobby(
      payload.code,
      client.id,
      user.sub || user.id,
      user.username,
    );

    if (!lobby) {
      client.emit('matchmaking:friend:error', {
        message: 'Lobby not found or expired',
      });
      return;
    }

    client.join(`lobby:${payload.code}`);
    client.emit('matchmaking:friend:joined', {
      code: payload.code,
      lobby: this.serializeLobby(lobby),
    });
  }

  @SubscribeMessage('matchmaking:lobby:ready')
  handleLobbyReady(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: LobbyReadyPayload,
  ): void {
    this.matchmakingService.setReady(payload.code, client.id);
  }

  // ─── Internal Handlers ───

  private handleMatchFound(result: MatchResult): void {
    const matchId = result.matchId;

    for (const player of result.players) {
      const opponent = result.players.find((p) => p.userId !== player.userId);
      this.server.to(player.socketId).emit('matchmaking:found', {
        matchId,
        opponent: opponent
          ? { userId: opponent.userId, username: opponent.username }
          : null,
        deckSize: result.deckSize,
        formatKey: result.formatKey,
      });
    }
  }

  private broadcastLobbyUpdate(code: string, lobby: FriendLobby): void {
    this.server.to(`lobby:${code}`).emit('matchmaking:lobby:update', {
      players: lobby.players.map((p) => ({
        userId: p.userId,
        username: p.username,
        ready: p.ready,
        isHost: p.socketId === lobby.hostSocketId,
      })),
    });
  }

  private handleLobbyMatchStart(lobby: FriendLobby): void {
    const matchId = `friend_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    for (const player of lobby.players) {
      const opponent = lobby.players.find((p) => p.userId !== player.userId);
      this.server.to(player.socketId).emit('matchmaking:found', {
        matchId,
        opponent: opponent
          ? { userId: opponent.userId, username: opponent.username }
          : null,
        deckSize: lobby.deckSize,
        formatKey: lobby.formatKey,
      });
    }
  }

  private serializeLobby(lobby: FriendLobby) {
    return {
      code: lobby.code,
      deckSize: lobby.deckSize,
      formatKey: lobby.formatKey,
      maxPlayers: lobby.maxPlayers,
      players: lobby.players.map((p) => ({
        userId: p.userId,
        username: p.username,
        ready: p.ready,
        isHost: p.socketId === lobby.hostSocketId,
      })),
    };
  }
}
