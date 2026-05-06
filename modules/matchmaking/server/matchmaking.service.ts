import { Injectable, Inject, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';

export interface QueueEntry {
  socketId: string;
  userId: string;
  username: string;
  deckSize: number;
  formatKey: string;
  disabledCardIds: string[];
  joinedAt: number;
}

export interface MatchResult {
  matchId: string;
  players: { socketId: string; userId: string; username: string }[];
  deckSize: number;
  formatKey: string;
  disabledCardIds: string[];
}

export interface FriendLobby {
  code: string;
  hostSocketId: string;
  hostUserId: string;
  deckSize: number;
  formatKey: string;
  /** How many players the format requires (2/3/4). */
  maxPlayers: number;
  players: LobbyPlayer[];
  createdAt: number;
}

export interface LobbyPlayer {
  socketId: string;
  userId: string;
  username: string;
  ready: boolean;
}

@Injectable()
export class MatchmakingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MatchmakingService.name);
  private readonly queue: QueueEntry[] = [];
  private readonly lobbies = new Map<string, FriendLobby>();
  private matchingInterval: NodeJS.Timeout | null = null;
  private lobbyCleanupInterval: NodeJS.Timeout | null = null;

  private readonly matchmakingTimeoutMs: number;
  private readonly lobbyTimeoutMs = 90_000;

  /** Callback set by the gateway to notify matched players */
  onMatchFound: ((result: MatchResult) => void) | null = null;

  /** Callback set by the gateway to notify timeout */
  onTimeout: ((socketId: string) => void) | null = null;

  /** Callback for lobby updates */
  onLobbyUpdate: ((code: string, lobby: FriendLobby) => void) | null = null;

  /** Callback for lobby match start */
  onLobbyStart: ((lobby: FriendLobby) => void) | null = null;

  constructor(@Inject(GAME_CONFIG) private readonly config: GameConfig) {
    this.matchmakingTimeoutMs = (config.match.matchmakingTimeoutSeconds || 60) * 1000;
  }

  onModuleInit() {
    // Run matching loop every 2 seconds
    this.matchingInterval = setInterval(() => this.runMatchingLoop(), 2000);
    // Cleanup expired lobbies every 10 seconds
    this.lobbyCleanupInterval = setInterval(() => this.cleanupLobbies(), 10_000);
  }

  onModuleDestroy() {
    if (this.matchingInterval) clearInterval(this.matchingInterval);
    if (this.lobbyCleanupInterval) clearInterval(this.lobbyCleanupInterval);
  }

  // ─── Queue Management ───

  addToQueue(entry: QueueEntry): void {
    // Remove any existing entry for this user
    this.removeFromQueue(entry.socketId);
    this.queue.push(entry);
    this.logger.log(`Player ${entry.userId} joined queue (format=${entry.formatKey}, deck=${entry.deckSize})`);
  }

  removeFromQueue(socketId: string): boolean {
    const index = this.queue.findIndex((e) => e.socketId === socketId);
    if (index !== -1) {
      const removed = this.queue.splice(index, 1)[0];
      this.logger.log(`Player ${removed.userId} left queue`);
      return true;
    }
    return false;
  }

  getQueuePosition(socketId: string): number {
    const index = this.queue.findIndex((e) => e.socketId === socketId);
    return index === -1 ? -1 : index + 1;
  }

  getQueueSize(): number {
    return this.queue.length;
  }

  // ─── Matching Loop ───

  /**
   * Look up the player count for a format key. Defaults to 2 (1v1) if the
   * format is not declared multi-player.
   */
  private playerCountForFormat(formatKey: string): number {
    const def = this.config.match.formats.find((f) => f.key === formatKey);
    return def?.playerCount ?? 2;
  }

  private runMatchingLoop(): void {
    const now = Date.now();

    // Check for timeouts first
    const timedOut: QueueEntry[] = [];
    for (let i = this.queue.length - 1; i >= 0; i--) {
      if (now - this.queue[i].joinedAt >= this.matchmakingTimeoutMs) {
        timedOut.push(...this.queue.splice(i, 1));
      }
    }
    for (const entry of timedOut) {
      this.logger.log(`Player ${entry.userId} matchmaking timed out`);
      this.onTimeout?.(entry.socketId);
    }

    // FIFO matching: group entries by (formatKey, deckSize) and emit a match
    // when N entries have accumulated, where N is the format's playerCount.
    const matched = new Set<number>();

    for (let i = 0; i < this.queue.length; i++) {
      if (matched.has(i)) continue;

      const a = this.queue[i];
      const required = this.playerCountForFormat(a.formatKey);
      const group: number[] = [i];

      for (let j = i + 1; j < this.queue.length && group.length < required; j++) {
        if (matched.has(j)) continue;
        const b = this.queue[j];
        if (b.formatKey === a.formatKey && b.deckSize === a.deckSize) {
          group.push(j);
        }
      }

      if (group.length === required) {
        for (const idx of group) matched.add(idx);

        const players = group.map((idx) => this.queue[idx]);
        const disabledSet = new Set<string>();
        for (const p of players) {
          for (const id of p.disabledCardIds) disabledSet.add(id);
        }

        const result: MatchResult = {
          matchId: this.generateMatchId(),
          players: players.map((p) => ({ socketId: p.socketId, userId: p.userId, username: p.username })),
          deckSize: a.deckSize,
          formatKey: a.formatKey,
          disabledCardIds: Array.from(disabledSet),
        };

        this.logger.log(`Match found: ${players.map((p) => p.userId).join(' vs ')} (${result.matchId}, format=${a.formatKey}, ${required}p)`);
        this.onMatchFound?.(result);
      }
    }

    // Remove matched entries (in reverse order to preserve indices)
    const matchedIndices = Array.from(matched).sort((a, b) => b - a);
    for (const idx of matchedIndices) {
      this.queue.splice(idx, 1);
    }
  }

  // ─── Friend Lobbies ───

  createLobby(
    hostSocketId: string,
    hostUserId: string,
    hostUsername: string,
    deckSize: number,
    formatKey: string,
  ): string {
    const code = this.generateLobbyCode();
    const maxPlayers = this.playerCountForFormat(formatKey);

    const lobby: FriendLobby = {
      code,
      hostSocketId,
      hostUserId: hostUserId,
      deckSize,
      formatKey,
      maxPlayers,
      players: [
        {
          socketId: hostSocketId,
          userId: hostUserId,
          username: hostUsername,
          // Friends mode is a private lobby — host explicitly created the
          // game, joiner explicitly entered the code. Both auto-ready so
          // the match starts as soon as the lobby fills.
          ready: true,
        },
      ],
      createdAt: Date.now(),
    };

    this.lobbies.set(code, lobby);
    this.logger.log(`Lobby ${code} created by ${hostUserId} (format=${formatKey}, ${maxPlayers}p)`);
    return code;
  }

  joinLobby(
    code: string,
    socketId: string,
    userId: string,
    username: string,
  ): FriendLobby | null {
    const lobby = this.lobbies.get(code);
    if (!lobby) return null;

    // Prevent duplicates
    if (lobby.players.some((p) => p.userId === userId)) {
      return lobby;
    }

    // Refuse to over-fill an N-player lobby
    if (lobby.players.length >= lobby.maxPlayers) {
      return null;
    }

    lobby.players.push({ socketId, userId, username, ready: true });
    this.logger.log(`Player ${userId} joined lobby ${code} (${lobby.players.length}/${lobby.maxPlayers})`);
    this.onLobbyUpdate?.(code, lobby);

    // Auto-start when full (friends mode = private lobby, no ready dance).
    if (lobby.players.length === lobby.maxPlayers && lobby.players.every((p) => p.ready)) {
      this.logger.log(`Lobby ${code} full (${lobby.maxPlayers}p), auto-starting match`);
      this.onLobbyStart?.(lobby);
      this.lobbies.delete(code);
    }
    return lobby;
  }

  setReady(code: string, socketId: string): FriendLobby | null {
    const lobby = this.lobbies.get(code);
    if (!lobby) return null;

    const player = lobby.players.find((p) => p.socketId === socketId);
    if (player) {
      player.ready = !player.ready;
    }

    this.onLobbyUpdate?.(code, lobby);

    // Start when the lobby is full AND every player is ready.
    if (lobby.players.length === lobby.maxPlayers && lobby.players.every((p) => p.ready)) {
      this.logger.log(`Lobby ${code} all ready (${lobby.maxPlayers}p), starting match`);
      this.onLobbyStart?.(lobby);
      this.lobbies.delete(code);
    }

    return lobby;
  }

  getLobby(code: string): FriendLobby | null {
    return this.lobbies.get(code) ?? null;
  }

  removePlayerFromLobby(socketId: string): void {
    for (const [code, lobby] of this.lobbies.entries()) {
      const index = lobby.players.findIndex((p) => p.socketId === socketId);
      if (index !== -1) {
        lobby.players.splice(index, 1);

        if (lobby.players.length === 0 || lobby.hostSocketId === socketId) {
          this.lobbies.delete(code);
          this.logger.log(`Lobby ${code} disbanded (host left)`);
        } else {
          this.onLobbyUpdate?.(code, lobby);
        }
        return;
      }
    }
  }

  private cleanupLobbies(): void {
    const now = Date.now();
    for (const [code, lobby] of this.lobbies.entries()) {
      if (now - lobby.createdAt >= this.lobbyTimeoutMs) {
        this.lobbies.delete(code);
        this.logger.log(`Lobby ${code} expired`);
      }
    }
  }

  // ─── Utilities ───

  private generateMatchId(): string {
    return `match_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  private generateLobbyCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code: string;
    do {
      code = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    } while (this.lobbies.has(code));
    return code;
  }
}
