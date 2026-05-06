import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { UseGuards, Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { TournamentMatch, TournamentRound } from '@card-game/core';
import { WsAuthGuard } from '@card-game/server';
import { TournamentService } from './tournament.service';

@WebSocketGateway({ namespace: '/tournament' })
@UseGuards(WsAuthGuard)
export class TournamentGateway implements OnGatewayDisconnect {
  @WebSocketServer()
  private server!: Server;

  private readonly logger = new Logger(TournamentGateway.name);

  /** userId -> socketId mapping for notifications */
  private userSockets = new Map<string, string>();

  constructor(private readonly tournamentService: TournamentService) {
    // Wire up service callbacks
    this.tournamentService.onTournamentCreated = (tournamentId, slots) => {
      this.server
        ?.to(`tournament:${tournamentId}`)
        .emit('tournament:bracket', { tournamentId });

      // Notify all human players
      for (const slot of slots) {
        if (!slot.isCpu) {
          const socketId = this.userSockets.get(slot.playerId);
          if (socketId) {
            this.server?.to(socketId).emit('tournament:started', { tournamentId });
          }
        }
      }
    };

    this.tournamentService.onMatchReady = (tournamentId, match) => {
      this.notifyMatchPlayers(tournamentId, match);
    };

    this.tournamentService.onMatchResult = (tournamentId, match) => {
      this.server
        ?.to(`tournament:${tournamentId}`)
        .emit('tournament:result', {
          tournamentId,
          round: match.round,
          matchIndex: match.matchIndex,
          winnerId: match.winnerId,
        });
    };

    this.tournamentService.onTournamentComplete = (tournamentId) => {
      this.server
        ?.to(`tournament:${tournamentId}`)
        .emit('tournament:complete', { tournamentId });
    };
  }

  handleDisconnect(client: Socket): void {
    const userId = client.data.user?.sub;
    if (userId) {
      this.userSockets.delete(userId);
    }
  }

  @SubscribeMessage('tournament:join-queue')
  async handleJoinQueue(@ConnectedSocket() client: Socket): Promise<void> {
    const user = client.data.user;
    const userId = user?.sub || user?.id;
    const username = user?.username || 'Player';

    if (!userId) return;

    this.userSockets.set(userId, client.id);

    const result = await this.tournamentService.joinQueue(userId, username);

    client.emit('tournament:queue-update', {
      position: result.position,
      total: result.total,
      size: this.tournamentService['tournamentConfig'].size,
    });

    // Broadcast updated queue count to all in queue
    this.server?.emit('tournament:queue-count', {
      count: this.tournamentService.getQueueCount(),
      size: this.tournamentService['tournamentConfig'].size,
    });
  }

  @SubscribeMessage('tournament:leave-queue')
  handleLeaveQueue(@ConnectedSocket() client: Socket): void {
    const userId = client.data.user?.sub;
    if (!userId) return;

    this.tournamentService.leaveQueue(userId);

    client.emit('tournament:queue-left');

    this.server?.emit('tournament:queue-count', {
      count: this.tournamentService.getQueueCount(),
      size: this.tournamentService['tournamentConfig'].size,
    });
  }

  @SubscribeMessage('tournament:subscribe')
  async handleSubscribe(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { tournamentId: string },
  ): Promise<void> {
    const userId = client.data.user?.sub;
    if (!userId) return;

    this.userSockets.set(userId, client.id);
    client.join(`tournament:${data.tournamentId}`);

    const tournament = await this.tournamentService.getTournament(
      data.tournamentId,
    );
    client.emit('tournament:bracket', {
      tournamentId: tournament.id,
      status: tournament.status,
      slots: tournament.slots,
      matches: tournament.matches,
      prizes: tournament.prizes,
    });
  }

  @SubscribeMessage('tournament:report-result')
  async handleReportResult(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: {
      tournamentId: string;
      matchIndex: number;
      round: TournamentRound;
      winnerId: string;
    },
  ): Promise<void> {
    try {
      const tournament = await this.tournamentService.reportResult(
        data.tournamentId,
        data.matchIndex,
        data.round,
        data.winnerId,
      );

      // Broadcast updated bracket
      this.server
        ?.to(`tournament:${data.tournamentId}`)
        .emit('tournament:bracket', {
          tournamentId: tournament.id,
          status: tournament.status,
          slots: tournament.slots,
          matches: tournament.matches,
          prizes: tournament.prizes,
        });
    } catch (error) {
      client.emit('tournament:error', {
        message: error instanceof Error ? error.message : 'Failed to report result',
      });
    }
  }

  // ─── Helpers ───

  private notifyMatchPlayers(
    tournamentId: string,
    match: TournamentMatch,
  ): void {
    const players = [match.player1, match.player2].filter(
      (p) => p && !p.isCpu,
    );

    for (const player of players) {
      if (!player) continue;
      const socketId = this.userSockets.get(player.playerId);
      if (socketId) {
        const opponent =
          player.playerId === match.player1?.playerId
            ? match.player2
            : match.player1;

        this.server?.to(socketId).emit('tournament:matched', {
          tournamentId,
          round: match.round,
          matchIndex: match.matchIndex,
          opponent: opponent
            ? { playerId: opponent.playerId, username: opponent.username, isCpu: opponent.isCpu }
            : null,
        });
      }
    }
  }
}
