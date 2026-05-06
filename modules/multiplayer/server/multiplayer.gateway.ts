import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { UseGuards, Inject, Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import {
  GameConfig,
  ActiveMatch,
  TurnState,
  Round,
  Card,
  findStatDef,
  compareStat2P,
  compareStatMulti,
  isGameOver,
  getWinnerId,
  getPlacements,
  getTopCard,
  addToClashPool,
  transferCards,
  getNextCaller,
  checkEliminations,
  deal,
  shuffle,
} from '@card-game/core';
import { GAME_CONFIG, WsAuthGuard } from '@card-game/server';

interface PlayerConnection {
  socketId: string;
  userId: string;
  username: string;
  connected: boolean;
  disconnectedAt?: number;
}

interface GameRoom {
  matchId: string;
  match: ActiveMatch;
  connections: PlayerConnection[];
  turnTimer: NodeJS.Timeout | null;
  cardPool: Card[];
}

@WebSocketGateway({ namespace: '/game' })
@UseGuards(WsAuthGuard)
export class MultiplayerGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  private server!: Server;

  private readonly logger = new Logger(MultiplayerGateway.name);
  private readonly rooms = new Map<string, GameRoom>();

  private readonly reconnectWindowMs: number;
  private readonly turnTimerSeconds: number;

  constructor(@Inject(GAME_CONFIG) private readonly config: GameConfig) {
    this.reconnectWindowMs = (config.match.reconnectWindowSeconds || 30) * 1000;
    this.turnTimerSeconds = config.match.turnTimerSeconds || 30;
  }

  handleConnection(client: Socket): void {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Client disconnected: ${client.id}`);
    this.handlePlayerDisconnect(client);
  }

  // ─── Room Management ───

  /**
   * Called by matchmaking to initialize a game room.
   * This is an internal method, not a socket event.
   */
  createRoom(
    matchId: string,
    players: { socketId: string; userId: string; username: string }[],
    deckSize: number,
    formatKey: string,
    cardPool: Card[],
  ): void {
    // Deal cards
    const decks = deal({
      cardPool,
      deckSize,
      playerCount: players.length,
      dealingConfig: this.config.match.dealing,
      categories: this.config.cards.categories,
    });

    const match: ActiveMatch = {
      matchId,
      type: 'online',
      status: 'in_progress',
      formatKey,
      playerCount: players.length,
      deckSize,
      players: players.map((p, i) => ({
        playerId: p.userId,
        username: p.username,
        deck: decks[i],
        eliminated: false,
        isCpu: false,
      })),
      phase: 'stat_call',
      currentCallerId: players[Math.floor(Math.random() * players.length)].userId,
      clashPool: [],
      roundNumber: 1,
      rounds: [],
      startedAt: new Date(),
    };

    const connections: PlayerConnection[] = players.map((p) => ({
      socketId: p.socketId,
      userId: p.userId,
      username: p.username,
      connected: true,
    }));

    const room: GameRoom = {
      matchId,
      match,
      connections,
      turnTimer: null,
      cardPool,
    };

    this.rooms.set(matchId, room);

    // Join socket.io room and send initial state
    for (const conn of connections) {
      const socket = this.server.sockets.sockets.get(conn.socketId);
      socket?.join(matchId);
    }

    this.broadcastTurnState(room);
    this.startTurnTimer(room);
  }

  // ─── Socket Events ───

  @SubscribeMessage('game:join')
  handleJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { matchId: string },
  ): void {
    const user = client.data.user;
    const userId = user.sub || user.id;
    const room = this.rooms.get(payload.matchId);

    if (!room) {
      client.emit('game:error', { message: 'Match not found' });
      return;
    }

    const conn = room.connections.find((c) => c.userId === userId);
    if (!conn) {
      client.emit('game:error', { message: 'Not a participant in this match' });
      return;
    }

    // Reconnection
    if (!conn.connected) {
      const elapsed = conn.disconnectedAt ? Date.now() - conn.disconnectedAt : 0;
      if (elapsed > this.reconnectWindowMs) {
        client.emit('game:error', { message: 'Reconnection window expired' });
        return;
      }

      conn.connected = true;
      conn.socketId = client.id;
      delete conn.disconnectedAt;

      client.join(payload.matchId);

      // Notify opponent of reconnection
      this.server.to(payload.matchId).emit('game:opponent-reconnected', {
        userId,
        username: conn.username,
      });

      client.emit('game:reconnected', {
        matchId: payload.matchId,
      });

      this.logger.log(`Player ${userId} reconnected to match ${payload.matchId}`);
    } else {
      // Update socket ID (e.g., page refresh)
      conn.socketId = client.id;
      client.join(payload.matchId);
    }

    // Send current state
    this.sendTurnState(room, conn);
  }

  @SubscribeMessage('game:call-stat')
  handleCallStat(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { matchId: string; statKey: string },
  ): void {
    const user = client.data.user;
    const userId = user.sub || user.id;
    const room = this.rooms.get(payload.matchId);

    if (!room) {
      client.emit('game:error', { message: 'Match not found' });
      return;
    }

    const match = room.match;
    if (match.phase !== 'stat_call' || match.currentCallerId !== userId) {
      client.emit('game:error', { message: 'Not your turn' });
      return;
    }

    this.clearTurnTimer(room);
    this.resolveRound(room, payload.statKey);
  }

  // ─── Game Logic ───

  private resolveRound(room: GameRoom, statKey: string): void {
    const match = room.match;
    const statDef = findStatDef(this.config.cards.stats, statKey);
    if (!statDef) return;

    const activePlayers = match.players.filter(
      (p) => !p.eliminated && p.deck.length > 0,
    );

    const participants = activePlayers.map((p) => ({
      playerId: p.playerId,
      card: p.deck[0],
    }));

    const result =
      activePlayers.length === 2
        ? compareStat2P(
            participants[0].card,
            participants[1].card,
            participants[0].playerId,
            participants[1].playerId,
            statDef,
          )
        : compareStatMulti(participants, statDef);

    const round: Round = {
      roundNumber: match.roundNumber,
      callerId: match.currentCallerId,
      statCalled: statKey,
      participants: participants.map((p) => ({
        playerId: p.playerId,
        card: p.card,
        statValue:
          result.values.find((v) => v.playerId === p.playerId)?.value || 0,
      })),
      winnerId: result.winnerId,
      isClash: result.isClash,
    };

    // Remove top cards
    const playedCards = activePlayers.map((p) => p.deck[0]);
    for (const player of activePlayers) {
      player.deck = player.deck.slice(1);
    }

    if (result.isClash) {
      match.clashPool = addToClashPool(match.clashPool, playedCards);
    } else if (result.winnerId) {
      const winner = match.players.find(
        (p) => p.playerId === result.winnerId,
      )!;
      const transfer = transferCards(winner, playedCards, match.clashPool);
      winner.deck = transfer.updatedWinner.deck;
      match.clashPool = transfer.clearedClashPool;
    }

    match.players = checkEliminations(match.players);
    match.rounds.push(round);
    match.roundNumber++;

    // Broadcast round result with all cards visible
    this.server.to(room.matchId).emit('game:round-result', {
      round,
      statKey,
    });

    if (isGameOver(match.players)) {
      match.phase = 'completed';
      match.status = 'completed';
      match.completedAt = new Date();

      const winnerId = getWinnerId(match.players);
      const placements = getPlacements(match.players);

      this.server.to(room.matchId).emit('game:match-over', {
        winnerId,
        placements,
        rounds: match.rounds,
        playerCardCounts: match.players.map((p) => p.deck.length),
      });

      this.rooms.delete(room.matchId);
      return;
    }

    // Next turn
    match.currentCallerId =
      result.winnerId ||
      getNextCaller(match.currentCallerId, match.players);
    match.phase = 'stat_call';

    // Brief delay before next turn state so clients can show resolution
    setTimeout(() => {
      this.broadcastTurnState(room);
      this.startTurnTimer(room);
    }, 2000);
  }

  // ─── Turn Timer ───

  private startTurnTimer(room: GameRoom): void {
    this.clearTurnTimer(room);

    room.turnTimer = setTimeout(() => {
      this.handleTurnTimeout(room);
    }, this.turnTimerSeconds * 1000);
  }

  private clearTurnTimer(room: GameRoom): void {
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
  }

  private handleTurnTimeout(room: GameRoom): void {
    const match = room.match;
    if (match.phase !== 'stat_call') return;

    // Auto-select a random callable stat
    const callableStats = this.config.cards.stats.filter(
      (s) => s.callable !== false,
    );
    const randomStat =
      callableStats[Math.floor(Math.random() * callableStats.length)];

    this.logger.log(
      `Turn timeout in match ${room.matchId}, auto-picking stat: ${randomStat.key}`,
    );

    this.resolveRound(room, randomStat.key);
  }

  // ─── Disconnect / Reconnect ───

  private handlePlayerDisconnect(client: Socket): void {
    for (const [matchId, room] of this.rooms.entries()) {
      const conn = room.connections.find((c) => c.socketId === client.id);
      if (!conn) continue;

      conn.connected = false;
      conn.disconnectedAt = Date.now();

      this.logger.log(
        `Player ${conn.userId} disconnected from match ${matchId}`,
      );

      // Notify other players
      this.server.to(matchId).emit('game:opponent-disconnected', {
        userId: conn.userId,
        username: conn.username,
        reconnectWindowSeconds: this.reconnectWindowMs / 1000,
      });

      // Start abandonment timer
      setTimeout(() => {
        if (!conn.connected) {
          this.logger.log(
            `Player ${conn.userId} failed to reconnect, abandoning match ${matchId}`,
          );
          room.match.status = 'abandoned';

          this.server.to(matchId).emit('game:match-over', {
            winnerId: room.connections.find(
              (c) => c.userId !== conn.userId && c.connected,
            )?.userId ?? null,
            placements: [],
            rounds: room.match.rounds,
            playerCardCounts: room.match.players.map((p) => p.deck.length),
            abandoned: true,
            abandonedBy: conn.userId,
          });

          this.clearTurnTimer(room);
          this.rooms.delete(matchId);
        }
      }, this.reconnectWindowMs);

      return;
    }
  }

  // ─── State Broadcasting ───

  private broadcastTurnState(room: GameRoom): void {
    for (const conn of room.connections) {
      if (conn.connected) {
        this.sendTurnState(room, conn);
      }
    }
  }

  private sendTurnState(room: GameRoom, conn: PlayerConnection): void {
    const match = room.match;
    const player = match.players.find((p) => p.playerId === conn.userId);
    if (!player) return;

    const turnState: TurnState = {
      phase: match.phase,
      isYourTurn: match.currentCallerId === conn.userId,
      yourDeckSize: player.deck.length,
      yourTopCard: getTopCard(player.deck),
      opponents: match.players
        .filter((p) => p.playerId !== conn.userId)
        .map((p) => ({
          playerId: p.playerId,
          username: p.username,
          deckSize: p.deck.length,
          eliminated: p.eliminated,
          isCpu: false,
          topCard:
            match.phase === 'resolution'
              ? getTopCard(p.deck) ?? undefined
              : undefined,
        })),
      clashPoolSize: match.clashPool.length,
      roundNumber: match.roundNumber,
      lastRound: match.rounds[match.rounds.length - 1] || null,
      formatKey: match.formatKey,
      totalPlayers: match.playerCount,
      activePlayers: match.players.filter((p) => !p.eliminated).length,
    };

    this.server.to(conn.socketId).emit('game:turn-state', turnState);
  }

  // ─── Utility ───

  getRoomCount(): number {
    return this.rooms.size;
  }

  getRoom(matchId: string): GameRoom | undefined {
    return this.rooms.get(matchId);
  }
}
