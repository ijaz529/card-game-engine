import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Animated,
} from 'react-native';
import {
  Card,
  TurnState,
  Round,
  StatDefinition,
} from '@card-game/core';
import {
  useTheme,
  useGameConfig,
  useSocket,
  GameCard,
  RoundResultOverlay,
  TurnTimer,
  ScoreTracker,
  DeckViewerModal,
  MatchIntroOverlay,
} from '@card-game/mobile';
import { findStatDef, getCallableStats } from '@card-game/core';

interface OnlineGameScreenProps {
  matchId: string;
  onMatchOver: (result: {
    winnerId: string | null;
    placements: string[];
  }) => void;
}

interface DisconnectState {
  disconnected: boolean;
  opponentDisconnected: boolean;
  opponentUsername?: string;
  reconnectSeconds: number;
}

export function OnlineGameScreen({ matchId, onMatchOver }: OnlineGameScreenProps) {
  const theme = useTheme();
  const config = useGameConfig();
  const { socket, connected } = useSocket({ namespace: 'game' });

  const [turnState, setTurnState] = useState<TurnState | null>(null);
  const [lastRound, setLastRound] = useState<Round | null>(null);
  const [showResolution, setShowResolution] = useState(false);
  const [showDeck, setShowDeck] = useState(false);
  const [matchOver, setMatchOver] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [disconnect, setDisconnect] = useState<DisconnectState>({
    disconnected: false,
    opponentDisconnected: false,
    reconnectSeconds: 0,
  });

  const reconnectCountdown = useRef<NodeJS.Timeout | null>(null);

  // Join the game room on mount
  useEffect(() => {
    if (!socket || !connected) return;

    socket.emit('game:join', { matchId });

    const handleTurnState = (state: TurnState) => {
      setTurnState(state);
      setShowResolution(false);
    };

    const handleRoundResult = (data: { round: Round; statKey: string }) => {
      setLastRound(data.round);
      setShowResolution(true);
    };

    const handleMatchOver = (data: {
      winnerId: string | null;
      placements: string[];
      abandoned?: boolean;
    }) => {
      setMatchOver(true);
      onMatchOver({ winnerId: data.winnerId, placements: data.placements });
    };

    const handleReconnected = () => {
      setDisconnect((prev) => ({ ...prev, disconnected: false }));
    };

    const handleOpponentDisconnected = (data: {
      userId: string;
      username: string;
      reconnectWindowSeconds: number;
    }) => {
      setDisconnect({
        disconnected: false,
        opponentDisconnected: true,
        opponentUsername: data.username,
        reconnectSeconds: data.reconnectWindowSeconds,
      });

      // Start countdown
      let remaining = data.reconnectWindowSeconds;
      if (reconnectCountdown.current) clearInterval(reconnectCountdown.current);
      reconnectCountdown.current = setInterval(() => {
        remaining--;
        setDisconnect((prev) => ({ ...prev, reconnectSeconds: remaining }));
        if (remaining <= 0 && reconnectCountdown.current) {
          clearInterval(reconnectCountdown.current);
        }
      }, 1000);
    };

    const handleOpponentReconnected = () => {
      setDisconnect({
        disconnected: false,
        opponentDisconnected: false,
        reconnectSeconds: 0,
      });
      if (reconnectCountdown.current) clearInterval(reconnectCountdown.current);
    };

    const handleError = (data: { message: string }) => {
      console.warn('[OnlineGame] Error:', data.message);
    };

    socket.on('game:turn-state', handleTurnState);
    socket.on('game:round-result', handleRoundResult);
    socket.on('game:match-over', handleMatchOver);
    socket.on('game:reconnected', handleReconnected);
    socket.on('game:opponent-disconnected', handleOpponentDisconnected);
    socket.on('game:opponent-reconnected', handleOpponentReconnected);
    socket.on('game:error', handleError);

    return () => {
      socket.off('game:turn-state', handleTurnState);
      socket.off('game:round-result', handleRoundResult);
      socket.off('game:match-over', handleMatchOver);
      socket.off('game:reconnected', handleReconnected);
      socket.off('game:opponent-disconnected', handleOpponentDisconnected);
      socket.off('game:opponent-reconnected', handleOpponentReconnected);
      socket.off('game:error', handleError);
      if (reconnectCountdown.current) clearInterval(reconnectCountdown.current);
    };
  }, [socket, connected, matchId, onMatchOver]);

  // Detect own disconnection
  useEffect(() => {
    if (!connected && turnState) {
      setDisconnect((prev) => ({ ...prev, disconnected: true }));
    }
  }, [connected, turnState]);

  const handleCallStat = useCallback(
    (statKey: string) => {
      if (!socket || !turnState?.isYourTurn) return;
      socket.emit('game:call-stat', { matchId, statKey });
    },
    [socket, matchId, turnState],
  );

  const callableStats = config.cards.stats.filter((s) => s.callable !== false);

  if (!turnState) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <Text style={[styles.loadingText, { color: theme.colors.text }]}>
          Loading game...
        </Text>
      </View>
    );
  }

  const opponent = turnState.opponents[0];

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Disconnect Overlay */}
      {(disconnect.disconnected || disconnect.opponentDisconnected) && (
        <View style={styles.disconnectOverlay}>
          <View style={[styles.disconnectBox, { backgroundColor: theme.colors.surface }]}>
            <Text style={[styles.disconnectTitle, { color: theme.colors.warning }]}>
              {disconnect.disconnected
                ? 'Connection Lost'
                : `${disconnect.opponentUsername} Disconnected`}
            </Text>
            <Text style={[styles.disconnectSubtext, { color: theme.colors.textSecondary }]}>
              {disconnect.disconnected
                ? 'Attempting to reconnect...'
                : `Waiting for reconnection... ${disconnect.reconnectSeconds}s`}
            </Text>
          </View>
        </View>
      )}

      {/* Score Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.playerInfo}
          activeOpacity={0.6}
          onPress={() => setShowDeck(true)}>
          <Text style={[styles.playerName, { color: theme.colors.text }]}>You</Text>
          <Text style={[styles.deckCount, { color: theme.colors.textSecondary }]}>
            {turnState.yourDeckSize} cards
          </Text>
          <Text style={[styles.viewDeckHint, { color: theme.colors.primary }]}>VIEW</Text>
        </TouchableOpacity>

        <View style={styles.roundBadge}>
          <Text style={[styles.roundText, { color: theme.colors.accent }]}>
            R{turnState.roundNumber}
          </Text>
        </View>

        {opponent && (
          <View style={[styles.playerInfo, styles.rightAligned]}>
            <Text style={[styles.playerName, { color: theme.colors.text }]}>
              {opponent.username}
            </Text>
            <Text style={[styles.deckCount, { color: theme.colors.textSecondary }]}>
              {opponent.deckSize} cards
            </Text>
          </View>
        )}
      </View>

      {/* Clash pool indicator */}
      {turnState.clashPoolSize > 0 && (
        <View style={[styles.clashBanner, { backgroundColor: theme.colors.warning + '30' }]}>
          <Text style={[styles.clashText, { color: theme.colors.warning }]}>
            Clash pool: {turnState.clashPoolSize} cards
          </Text>
        </View>
      )}

      {/* Turn Timer */}
      {turnState.phase === 'stat_call' && turnState.isYourTurn && introDone && (
        <TurnTimer
          durationSeconds={config.match.turnTimerSeconds}
          onTimeout={() => {}}
        />
      )}

      {/* Game Area */}
      <View style={styles.gameArea}>
        {/* Stat call phase: show your card with callable stats */}
        {!(showResolution && lastRound) && (
          <View style={styles.turnContainer}>
            {turnState.yourTopCard ? (
              <>
                <GameCard card={turnState.yourTopCard} size="large" />

                {turnState.isYourTurn && (
                  <View style={styles.statButtons}>
                    <Text style={[styles.callPrompt, { color: theme.colors.textSecondary }]}>
                      Pick a stat to call:
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.statButtonsRow}
                    >
                      {callableStats.map((stat) => (
                        <TouchableOpacity
                          key={stat.key}
                          style={[
                            styles.statButton,
                            { backgroundColor: theme.colors.primary },
                          ]}
                          onPress={() => handleCallStat(stat.key)}
                        >
                          <Text style={styles.statButtonLabel}>{stat.label}</Text>
                          <Text style={styles.statButtonValue}>
                            {turnState.yourTopCard?.stats[stat.key] ?? '-'}
                            {stat.unit || ''}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {!turnState.isYourTurn && (
                  <Text style={[styles.waitingText, { color: theme.colors.textSecondary }]}>
                    Waiting for {opponent?.username ?? 'opponent'} to call...
                  </Text>
                )}
              </>
            ) : (
              <Text style={[styles.waitingText, { color: theme.colors.textSecondary }]}>
                No cards remaining
              </Text>
            )}
          </View>
        )}
      </View>

      {/* Cinematic round-result overlay — same component used by arcade
          (CPU) mode for visual parity. */}
      {showResolution && lastRound && (() => {
        const statDef = findStatDef(config.cards.stats, lastRound.statCalled);
        if (!statDef) return null;
        const meId = turnState.yourPlayerId;
        const me = lastRound.participants.find((p) => p.playerId === meId);
        const participants = lastRound.participants.map((p) => {
          const isYou = p.playerId === meId;
          return {
            cardName: (p.card as { title?: string; name?: string }).title
              ?? (p.card as { name?: string }).name
              ?? p.playerId,
            cardImage: (p.card as { imageUrl?: string }).imageUrl ?? '',
            value: p.statValue,
            label: isYou ? 'YOU' : (turnState.opponents.find((o) => o.playerId === p.playerId)?.username ?? 'OPP'),
            isYou,
            isWinner: !lastRound.isClash && lastRound.winnerId === p.playerId,
          };
        });
        const youWon = lastRound.isClash
          ? null
          : (me ? lastRound.winnerId === me.playerId : null);
        return (
          <RoundResultOverlay
            participants={participants}
            statDef={statDef}
            isClash={lastRound.isClash}
            youWon={youWon}
            isCpuRound={false}
            autoAdvanceMs={config.match.roundResultAutoAdvanceMs ?? 5000}
            onNextRound={() => setShowResolution(false)}
          />
        );
      })()}

      {/* Deck viewer modal — same component used by arcade mode. Online
          TurnState exposes only yourTopCard (server doesn't currently ship
          the full ordered deck). Show that as a single-card peek so the
          player can at least see their next card; parity with arcade for
          a full deck list requires server-side TurnState.yourDeck addition. */}
      <DeckViewerModal
        visible={showDeck}
        deck={turnState.yourTopCard ? [turnState.yourTopCard] : []}
        stats={callableStats}
        onClose={() => setShowDeck(false)}
      />

      {!introDone && turnState.roundNumber === 1 && (
        <MatchIntroOverlay
          leftName="YOU"
          rightName={opponent?.username ?? 'OPP'}
          leftWon={turnState.isYourTurn}
          onDone={() => setIntroDone(true)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 48,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  playerInfo: {
    flex: 1,
  },
  rightAligned: {
    alignItems: 'flex-end',
  },
  playerName: {
    fontSize: 16,
    fontWeight: '700',
  },
  deckCount: {
    fontSize: 12,
  },
  viewDeckHint: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 2,
  },
  roundBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  roundText: {
    fontSize: 14,
    fontWeight: '800',
  },
  clashBanner: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    marginHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  clashText: {
    fontSize: 12,
    fontWeight: '600',
  },
  gameArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  turnContainer: {
    alignItems: 'center',
  },
  resolutionContainer: {
    alignItems: 'center',
  },
  cardsRow: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
  },
  resolutionCard: {
    alignItems: 'center',
  },
  resultLabel: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 8,
    textTransform: 'uppercase',
  },
  statButtons: {
    marginTop: 24,
    width: '100%',
  },
  callPrompt: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
    textAlign: 'center',
  },
  statButtonsRow: {
    gap: 8,
    paddingHorizontal: 4,
  },
  statButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    minWidth: 80,
  },
  statButtonLabel: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '500',
  },
  statButtonValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  waitingText: {
    fontSize: 14,
    marginTop: 24,
    fontStyle: 'italic',
  },
  disconnectOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  disconnectBox: {
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    marginHorizontal: 32,
  },
  disconnectTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },
  disconnectSubtext: {
    fontSize: 14,
    textAlign: 'center',
  },
});
