import { useState, useCallback, useRef } from 'react';
import {
  Card,
  TurnPhase,
  MatchRewards,
  ActiveMatch,
  PlayerState,
  Round,
  compareStat2P,
  compareStatMulti,
  findStatDef,
  getCallableStats,
  cpuSelectStat,
  isGameOver,
  getWinnerId,
  getPlacements,
  getTopCard,
  addToClashPool,
  transferCards,
  getNextCaller,
  coinToss,
  checkEliminations,
  GameConfig,
  CpuDifficulty,
} from '@card-game/core';

export interface GameState {
  matchId: string | null;
  phase: TurnPhase;
  isYourTurn: boolean;
  yourDeckSize: number;
  yourTopCard: Card | null;
  /** Full ordered list of remaining cards in the player's deck. */
  yourDeck: Card[];
  opponents: {
    playerId: string;
    username: string;
    deckSize: number;
    eliminated: boolean;
    isCpu: boolean;
    topCard?: Card;
  }[];
  clashPoolSize: number;
  roundNumber: number;
  lastRound: Round | null;
  rounds: Round[];
  rewards: MatchRewards | null;
  result: 'win' | 'loss' | 'draw' | null;
  placement: number | null;
  error: string | null;
}

const INITIAL_STATE: GameState = {
  matchId: null,
  phase: 'stat_call',
  isYourTurn: false,
  yourDeckSize: 0,
  yourTopCard: null,
  yourDeck: [],
  opponents: [],
  clashPoolSize: 0,
  roundNumber: 0,
  lastRound: null,
  rounds: [],
  rewards: null,
  result: null,
  placement: null,
  error: null,
};

/**
 * Core game hook — manages game state for CPU and local matches.
 * For online matches, state is synced via socket events instead.
 */
export function useGame(config: GameConfig) {
  const [state, setState] = useState<GameState>(INITIAL_STATE);
  const matchRef = useRef<ActiveMatch | null>(null);

  const updateFromMatch = useCallback((match: ActiveMatch, playerId: string) => {
    const you = match.players.find((p) => p.playerId === playerId);
    if (!you) return;

    const opponents = match.players
      .filter((p) => p.playerId !== playerId)
      .map((p) => ({
        playerId: p.playerId,
        username: p.username,
        deckSize: p.deck.length,
        eliminated: p.eliminated,
        isCpu: p.isCpu,
        topCard: match.phase === 'resolution' ? getTopCard(p.deck) ?? undefined : undefined,
      }));

    setState((prev) => ({
      ...prev,
      matchId: match.matchId,
      phase: match.phase,
      isYourTurn: match.currentCallerId === playerId,
      yourDeckSize: you.deck.length,
      yourTopCard: getTopCard(you.deck),
      yourDeck: [...you.deck],
      opponents,
      clashPoolSize: match.clashPool.length,
      roundNumber: match.roundNumber,
      lastRound: match.rounds[match.rounds.length - 1] || null,
      rounds: [...match.rounds],
    }));
  }, []);

  /**
   * Start a CPU match with dealt decks.
   */
  const startCpuMatch = useCallback((
    matchId: string,
    playerId: string,
    playerDeck: Card[],
    cpuDecks: { playerId: string; username: string; deck: Card[] }[],
  ) => {
    const players: PlayerState[] = [
      { playerId, username: 'You', deck: playerDeck, eliminated: false, isCpu: false },
      ...cpuDecks.map((c) => ({
        playerId: c.playerId,
        username: c.username,
        deck: c.deck,
        eliminated: false,
        isCpu: true,
      })),
    ];

    const firstCaller = coinToss(players);

    const match: ActiveMatch = {
      matchId,
      type: 'cpu',
      status: 'in_progress',
      formatKey: config.match.formats[0].key,
      playerCount: players.length,
      deckSize: playerDeck.length,
      players,
      phase: 'stat_call',
      currentCallerId: firstCaller,
      clashPool: [],
      roundNumber: 1,
      rounds: [],
      startedAt: new Date(),
    };

    matchRef.current = match;
    updateFromMatch(match, playerId);
  }, [config, updateFromMatch]);

  /**
   * Player calls a stat.
   */
  const callStat = useCallback((statKey: string, playerId: string) => {
    const match = matchRef.current;
    if (!match || match.phase !== 'stat_call') return;
    if (match.currentCallerId !== playerId) return;

    const statDef = findStatDef(config.cards.stats, statKey);
    if (!statDef) return;

    // Gather participants (all active players)
    const activePlayers = match.players.filter((p) => !p.eliminated && p.deck.length > 0);
    const participants = activePlayers.map((p) => ({
      playerId: p.playerId,
      card: p.deck[0],
    }));

    // Compare
    const result = activePlayers.length === 2
      ? compareStat2P(participants[0].card, participants[1].card, participants[0].playerId, participants[1].playerId, statDef)
      : compareStatMulti(participants, statDef);

    // Build round record
    const round: Round = {
      roundNumber: match.roundNumber,
      callerId: playerId,
      statCalled: statKey,
      participants: participants.map((p) => ({
        playerId: p.playerId,
        card: p.card,
        statValue: result.values.find((v) => v.playerId === p.playerId)?.value || 0,
      })),
      winnerId: result.winnerId,
      isClash: result.isClash,
    };

    // Remove top cards from all active players
    const playedCards = activePlayers.map((p) => p.deck[0]);
    for (const player of activePlayers) {
      player.deck = player.deck.slice(1);
    }

    if (result.isClash) {
      // Add to clash pool
      match.clashPool = addToClashPool(match.clashPool, playedCards);
    } else if (result.winnerId) {
      // Winner takes played cards + clash pool
      const winner = match.players.find((p) => p.playerId === result.winnerId)!;
      const transfer = transferCards(winner, playedCards, match.clashPool);
      winner.deck = transfer.updatedWinner.deck;
      match.clashPool = transfer.clearedClashPool;
    }

    // Check eliminations
    match.players = checkEliminations(match.players);

    // Record round
    match.rounds.push(round);
    match.roundNumber++;

    // Check game over
    if (isGameOver(match.players)) {
      match.phase = 'completed';
      match.status = 'completed';
      match.completedAt = new Date();

      const winnerId = getWinnerId(match.players);
      const placements = getPlacements(match.players);
      const playerPlacement = placements.indexOf(playerId) + 1;

      const duration = Math.floor(
        (match.completedAt.getTime() - match.startedAt.getTime()) / 1000,
      );

      setState((prev) => ({
        ...prev,
        phase: 'completed',
        result: winnerId === playerId ? 'win' : winnerId === null ? 'draw' : 'loss',
        placement: playerPlacement,
        rewards: {
          xp: winnerId === playerId ? 100 : 25,
          coins: winnerId === playerId ? (config.economy?.matchRewards?.quick_match?.win || 0) : (config.economy?.matchRewards?.quick_match?.loss || 0),
          bonuses: {},
          matchDuration: duration,
        },
        lastRound: round,
      }));
      return;
    }

    // Next turn
    match.currentCallerId = result.winnerId || getNextCaller(match.currentCallerId, match.players);
    match.phase = 'stat_call';

    updateFromMatch(match, playerId);
    setState((prev) => ({ ...prev, lastRound: round }));
  }, [config, updateFromMatch]);

  /**
   * CPU takes its turn.
   */
  const cpuTurn = useCallback((playerId: string, difficulty: CpuDifficulty) => {
    const match = matchRef.current;
    if (!match || match.phase !== 'stat_call') return;

    const cpuPlayer = match.players.find((p) => p.playerId === match.currentCallerId);
    if (!cpuPlayer || !cpuPlayer.isCpu) return;

    const cpuCard = getTopCard(cpuPlayer.deck);
    if (!cpuCard) return;

    const opponentCards = match.players
      .filter((p) => p.playerId !== cpuPlayer.playerId && !p.eliminated && p.deck.length > 0)
      .map((p) => p.deck[0]);

    const decision = cpuSelectStat(
      cpuCard,
      opponentCards,
      difficulty,
      config.cards.stats,
      cpuCard.category,
      config.cards.categories,
    );

    // Call the stat as the CPU
    callStat(decision.statKey, cpuPlayer.playerId);
  }, [config, callStat]);

  const reset = useCallback(() => {
    matchRef.current = null;
    setState(INITIAL_STATE);
  }, []);

  return {
    ...state,
    startCpuMatch,
    callStat,
    cpuTurn,
    reset,
  };
}
