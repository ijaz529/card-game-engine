import { Card } from '../types/card';
import { PlayerState, ActiveMatch } from '../types/match';

/**
 * Check if a player has won the match (has all cards).
 */
export function hasWon(deckSize: number, totalMatchCards: number): boolean {
  return deckSize >= totalMatchCards;
}

/**
 * Check if a player has lost (no cards remaining).
 */
export function hasLost(deckSize: number): boolean {
  return deckSize === 0;
}

/**
 * Check if the game is over.
 * Game ends when any player has all cards OR only one player has cards remaining.
 */
export function isGameOver(players: PlayerState[]): boolean {
  const activePlayers = players.filter((p) => !p.eliminated && p.deck.length > 0);
  return activePlayers.length <= 1;
}

/**
 * Get the winner of a completed game.
 * Returns the player with the most cards, or null if draw.
 */
export function getWinnerId(players: PlayerState[]): string | null {
  const sorted = [...players].sort((a, b) => b.deck.length - a.deck.length);
  if (sorted[0].deck.length === 0) return null; // All eliminated (shouldn't happen)
  if (sorted.length > 1 && sorted[0].deck.length === sorted[1].deck.length) return null; // Draw
  return sorted[0].playerId;
}

/**
 * Get placement order (1st, 2nd, 3rd, 4th) based on remaining cards.
 */
export function getPlacements(players: PlayerState[]): string[] {
  return [...players]
    .sort((a, b) => b.deck.length - a.deck.length)
    .map((p) => p.playerId);
}

/**
 * Get the top card from a player's deck.
 */
export function getTopCard(deck: Card[]): Card | null {
  return deck.length > 0 ? deck[0] : null;
}

/**
 * Remove and return the top card from a deck.
 */
export function drawCard(deck: Card[]): { card: Card; remaining: Card[] } | null {
  if (deck.length === 0) return null;
  return { card: deck[0], remaining: deck.slice(1) };
}

/**
 * Transfer cards to the winner after a round.
 * Winner gets all played cards + clash pool.
 */
export function transferCards(
  winner: PlayerState,
  playedCards: Card[],
  clashPool: Card[],
): { updatedWinner: PlayerState; clearedClashPool: Card[] } {
  return {
    updatedWinner: {
      ...winner,
      deck: [...winner.deck, ...playedCards, ...clashPool],
    },
    clearedClashPool: [],
  };
}

/**
 * Add cards to the clash pool (on a tie).
 */
export function addToClashPool(
  currentPool: Card[],
  playedCards: Card[],
): Card[] {
  return [...currentPool, ...playedCards];
}

/**
 * Determine the next caller in rotation.
 * For multi-player, rotates among active (non-eliminated) players.
 */
export function getNextCaller(
  currentCallerId: string,
  players: PlayerState[],
): string {
  const activePlayers = players.filter(
    (p) => !p.eliminated && p.deck.length > 0,
  );
  if (activePlayers.length === 0) return currentCallerId;

  const currentIndex = activePlayers.findIndex(
    (p) => p.playerId === currentCallerId,
  );
  const nextIndex = (currentIndex + 1) % activePlayers.length;
  return activePlayers[nextIndex].playerId;
}

/**
 * Perform a coin toss to determine who goes first.
 */
export function coinToss(players: PlayerState[]): string {
  const index = Math.floor(Math.random() * players.length);
  return players[index].playerId;
}

/**
 * Check if a player should be eliminated (multi-player mode).
 */
export function checkEliminations(players: PlayerState[]): PlayerState[] {
  return players.map((p) => ({
    ...p,
    eliminated: p.eliminated || p.deck.length === 0,
  }));
}

/**
 * Get total cards in the match (for win condition checking).
 */
export function getTotalMatchCards(match: ActiveMatch): number {
  return match.deckSize * match.playerCount;
}
