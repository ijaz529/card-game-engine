import { Inject, UseGuards } from '@nestjs/common';
import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import {
  GameConfig,
  ActiveMatch,
  Round,
  TurnState,
  OpponentInfo,
  MatchRewards,
  findStatDef,
  compareStat2P,
  compareStatMulti,
  getTopCard,
  addToClashPool,
  transferCards,
  checkEliminations,
  isGameOver,
  getWinnerId,
  getPlacements,
  getNextCaller,
  cpuSelectStat,
} from '@card-game/core';
import { GAME_CONFIG, WsAuthGuard } from '@card-game/server';
import { ArcadeService } from './arcade.service';

const TURN_TIMEOUT_MS = 30_000;

@WebSocketGateway({ namespace: '/game', cors: { origin: '*' } })
export class GameGateway implements OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  /** Turn timers keyed by matchId */
  private turnTimers = new Map<string, NodeJS.Timeout>();

  constructor(
    private readonly arcadeService: ArcadeService,
    @Inject(GAME_CONFIG) private readonly config: GameConfig,
  ) {}

  handleDisconnect(client: Socket) {
    // Clean up is handled via forfeit or reconnection logic at a higher level
  }

  @UseGuards(WsAuthGuard)
  @SubscribeMessage('game:call-stat')
  async handleCallStat(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { statKey: string },
  ): Promise<void> {
    const userId = client.data.user?.sub;
    if (!userId) return;

    const match = this.arcadeService.getActiveMatch(userId);
    if (!match || match.phase !== 'stat_call') return;
    if (match.currentCallerId !== userId) return;

    this.clearTurnTimer(match.matchId);
    this.processStatCall(match, data.statKey, userId, client);
  }

  @UseGuards(WsAuthGuard)
  @SubscribeMessage('game:forfeit')
  async handleForfeit(@ConnectedSocket() client: Socket): Promise<void> {
    const userId = client.data.user?.sub;
    if (!userId) return;

    const match = this.arcadeService.getActiveMatch(userId);
    if (!match) return;

    this.clearTurnTimer(match.matchId);
    await this.arcadeService.forfeitMatch(userId);

    client.emit('game:match-over', {
      result: 'forfeit',
      winnerId: null,
      rewards: null,
    });
  }

  // ─── Core Game Logic ───

  private async processStatCall(
    match: ActiveMatch,
    statKey: string,
    callerId: string,
    client: Socket,
  ): Promise<void> {
    const statDef = findStatDef(this.config.cards.stats, statKey);
    if (!statDef) return;

    const activePlayers = match.players.filter(
      (p) => !p.eliminated && p.deck.length > 0,
    );
    const participants = activePlayers.map((p) => ({
      playerId: p.playerId,
      card: p.deck[0],
    }));

    // Compare stats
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

    // Build round record
    const round: Round = {
      roundNumber: match.roundNumber,
      callerId,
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

    // Send round result
    client.emit('game:round-result', { round });

    // Check game over
    if (isGameOver(match.players)) {
      match.phase = 'completed';
      const winnerId = getWinnerId(match.players);
      const placements = getPlacements(match.players);

      const duration = Math.floor(
        (Date.now() - new Date(match.startedAt).getTime()) / 1000,
      );

      const humanPlayer = match.players.find((p) => !p.isCpu);
      const isWin = winnerId === humanPlayer?.playerId;
      const matchRewardConfig =
        this.config.economy?.matchRewards?.quick_match;

      const rewards: MatchRewards = {
        xp: isWin ? 100 : 25,
        coins: isWin
          ? (matchRewardConfig?.win ?? 0)
          : (matchRewardConfig?.loss ?? 0),
        bonuses: {},
        matchDuration: duration,
      };

      await this.arcadeService.completeMatch(match, winnerId, placements);

      client.emit('game:match-over', {
        result: winnerId === humanPlayer?.playerId ? 'win' : winnerId ? 'loss' : 'draw',
        winnerId,
        placements,
        rewards,
      });
      return;
    }

    // Next turn
    match.currentCallerId =
      result.winnerId ||
      getNextCaller(match.currentCallerId, match.players);
    match.phase = 'stat_call';

    await this.arcadeService.saveMatchState(match);

    // Build turn state for the human player
    const humanPlayerId = match.players.find((p) => !p.isCpu)?.playerId;
    if (humanPlayerId) {
      const turnState = this.buildTurnState(match, humanPlayerId);
      client.emit('game:turn-state', turnState);
    }

    // If it's now a CPU player's turn, auto-play after a short delay
    const currentPlayer = match.players.find(
      (p) => p.playerId === match.currentCallerId,
    );
    if (currentPlayer?.isCpu) {
      setTimeout(() => this.handleCpuTurn(match, client), 1500);
    } else {
      // Start turn timer for human player
      this.startTurnTimer(match, client);
    }
  }

  private handleCpuTurn(match: ActiveMatch, client: Socket): void {
    const cpuPlayer = match.players.find(
      (p) => p.playerId === match.currentCallerId,
    );
    if (!cpuPlayer || !cpuPlayer.isCpu) return;

    const cpuCard = getTopCard(cpuPlayer.deck);
    if (!cpuCard) return;

    const difficultyDef = this.config.match.cpuDifficulties.find(
      (d) => d.key === match.difficulty,
    );
    if (!difficultyDef) return;

    const opponentCards = match.players
      .filter(
        (p) =>
          p.playerId !== cpuPlayer.playerId &&
          !p.eliminated &&
          p.deck.length > 0,
      )
      .map((p) => p.deck[0]);

    const decision = cpuSelectStat(
      cpuCard,
      opponentCards,
      difficultyDef,
      this.config.cards.stats,
      cpuCard.category,
      this.config.cards.categories,
    );

    this.processStatCall(match, decision.statKey, cpuPlayer.playerId, client);
  }

  // ─── Turn Timer ───

  private startTurnTimer(match: ActiveMatch, client: Socket): void {
    this.clearTurnTimer(match.matchId);

    const timeout = setTimeout(() => {
      // Auto-forfeit on timeout
      this.arcadeService.forfeitMatch(match.players.find((p) => !p.isCpu)?.playerId || '');
      client.emit('game:match-over', {
        result: 'timeout',
        winnerId: null,
        rewards: null,
      });
    }, TURN_TIMEOUT_MS);

    this.turnTimers.set(match.matchId, timeout);
  }

  private clearTurnTimer(matchId: string): void {
    const timer = this.turnTimers.get(matchId);
    if (timer) {
      clearTimeout(timer);
      this.turnTimers.delete(matchId);
    }
  }

  // ─── Helpers ───

  private buildTurnState(match: ActiveMatch, playerId: string): TurnState {
    const you = match.players.find((p) => p.playerId === playerId);
    if (!you) {
      throw new Error('Player not found in match');
    }

    const opponents: OpponentInfo[] = match.players
      .filter((p) => p.playerId !== playerId)
      .map((p) => ({
        playerId: p.playerId,
        username: p.username,
        deckSize: p.deck.length,
        eliminated: p.eliminated,
        isCpu: p.isCpu,
        topCard:
          match.phase === 'resolution' ? getTopCard(p.deck) ?? undefined : undefined,
      }));

    return {
      phase: match.phase,
      isYourTurn: match.currentCallerId === playerId,
      yourDeckSize: you.deck.length,
      yourTopCard: getTopCard(you.deck),
      opponents,
      clashPoolSize: match.clashPool.length,
      roundNumber: match.roundNumber,
      lastRound: match.rounds[match.rounds.length - 1] || null,
      formatKey: match.formatKey,
      totalPlayers: match.playerCount,
      activePlayers: match.players.filter((p) => !p.eliminated).length,
    };
  }
}
