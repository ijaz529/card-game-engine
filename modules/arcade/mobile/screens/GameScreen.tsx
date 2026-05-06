import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { StatDefinition, findStatDef, getCallableStats } from '@card-game/core';
import {
  useTheme,
  useGameConfig,
  useGame,
  GameCard,
  TurnTimer,
  ScoreTracker,
  RoundResultOverlay,
  DeckViewerModal,
  MatchIntroOverlay,
} from '@card-game/mobile';

interface GameScreenProps {
  /** Called when the match ends */
  onMatchEnd: (result: { result: 'win' | 'loss' | 'draw'; rewards: any; rounds: any[] }) => void;
  /** Called when user forfeits */
  onForfeit: () => void;
  /** Match setup details, passed from PlaySetupScreen */
  matchSetup: {
    matchId: string;
    playerId: string;
    playerDeck: any[];
    cpuDecks: { playerId: string; username: string; deck: any[] }[];
    difficulty: string;
  };
}

export function GameScreen({
  onMatchEnd,
  onForfeit,
  matchSetup,
}: GameScreenProps) {
  const theme = useTheme();
  const config = useGameConfig();
  const game = useGame(config);

  const [showComparison, setShowComparison] = useState(false);
  const [showDeck, setShowDeck] = useState(false);
  const [cpuThinking, setCpuThinking] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [comparisonData, setComparisonData] = useState<{
    statDef: StatDefinition;
    participants: import('@card-game/mobile').RoundResultParticipant[];
    isClash: boolean;
    youWon: boolean | null;
    isCpuRound: boolean;
  } | null>(null);

  const callableStats = useMemo(
    () => getCallableStats(config.cards.stats),
    [config.cards.stats],
  );

  const difficultyDef = useMemo(
    () =>
      config.match.cpuDifficulties.find((d) => d.key === matchSetup.difficulty),
    [config.match.cpuDifficulties, matchSetup.difficulty],
  );

  // Start match on mount
  useEffect(() => {
    game.startCpuMatch(
      matchSetup.matchId,
      matchSetup.playerId,
      matchSetup.playerDeck,
      matchSetup.cpuDecks,
    );
  }, []);

  // Handle match completion
  useEffect(() => {
    if (game.result) {
      onMatchEnd({ result: game.result, rewards: game.rewards, rounds: game.rounds });
    }
  }, [game.result]);

  // Map the resolved round into RoundResultOverlay's participant shape so
  // we get the same cinematic side-by-side comparison the cricket app uses.
  useEffect(() => {
    if (game.lastRound && game.phase !== 'completed') {
      const round = game.lastRound;
      const statDef = findStatDef(config.cards.stats, round.statCalled);
      if (!statDef) return;

      const participants: import('@card-game/mobile').RoundResultParticipant[] = round.participants.map((p) => {
        const isYou = p.playerId === matchSetup.playerId;
        return {
          cardName: (p.card as { title?: string; name?: string }).title
            ?? (p.card as { name?: string }).name
            ?? p.playerId,
          cardImage: (p.card as { imageUrl?: string }).imageUrl ?? '',
          value: p.statValue,
          label: isYou ? 'YOU' : 'CPU',
          isYou,
          isWinner: !round.isClash && round.winnerId === p.playerId,
        };
      });

      setComparisonData({
        statDef,
        participants,
        isClash: round.isClash,
        youWon: round.isClash ? null : round.winnerId === matchSetup.playerId,
        isCpuRound: round.callerId !== matchSetup.playerId,
      });
      setShowComparison(true);
    }
  }, [game.lastRound]);

  // CPU is thinking. We surface a "CPU IS THINKING…" pill during the pause
  // so the player has a beat to read their own card before the round resolves
  // — pacing-parity with wrestle-cards. The delay (`cpuThinkingMs`) is read
  // from game config so each game can tune it.
  // CPU thinking is randomised between cpuThinkingMs (min) and
  // cpuThinkingMaxMs (max) so each round feels less mechanical. Defaults
  // 4000–7000ms mirror wrestle-cards' 5–8s pacing (slightly tightened).
  const cpuThinkingMin = config.match.cpuThinkingMs ?? 4000;
  const cpuThinkingMax = config.match.cpuThinkingMaxMs ?? 7000;
  const cpuThinkingMs = cpuThinkingMin + Math.floor(Math.random() * Math.max(0, cpuThinkingMax - cpuThinkingMin));
  useEffect(() => {
    if (
      !game.isYourTurn &&
      game.phase === 'stat_call' &&
      difficultyDef &&
      game.matchId &&
      introDone
    ) {
      setCpuThinking(true);
      const timer = setTimeout(() => {
        setCpuThinking(false);
        game.cpuTurn(matchSetup.playerId, difficultyDef);
      }, cpuThinkingMs);
      return () => {
        clearTimeout(timer);
        setCpuThinking(false);
      };
    }
    setCpuThinking(false);
  }, [game.isYourTurn, game.phase, game.roundNumber, cpuThinkingMs, introDone]);

  const handleCallStat = useCallback(
    (statKey: string) => {
      if (!game.isYourTurn || game.phase !== 'stat_call') return;
      game.callStat(statKey, matchSetup.playerId);
    },
    [game.isYourTurn, game.phase, matchSetup.playerId],
  );

  const handleForfeit = useCallback(() => {
    Alert.alert('Forfeit Match', 'Are you sure you want to forfeit?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Forfeit',
        style: 'destructive',
        onPress: onForfeit,
      },
    ]);
  }, [onForfeit]);

  const styles = createStyles(theme);
  const totalCards =
    game.yourDeckSize +
    game.opponents.reduce((sum, o) => sum + o.deckSize, 0) +
    game.clashPoolSize;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleForfeit}>
          <Text style={styles.forfeitText}>Forfeit</Text>
        </TouchableOpacity>
        <Text style={styles.roundText}>Round {game.roundNumber}</Text>
        <View style={styles.headerRight}>
          <TouchableOpacity onPress={() => setShowDeck(true)} style={styles.deckButton}>
            <Text style={styles.deckButtonText}>DECK ({game.yourDeckSize})</Text>
          </TouchableOpacity>
          <TurnTimer
            totalSeconds={config.match.turnTimerSeconds}
            active={game.isYourTurn && game.phase === 'stat_call' && introDone}
            size="small"
          />
        </View>
      </View>

      {/* Opponent Info */}
      <View style={styles.opponentSection}>
        {game.opponents.map((opp) => (
          <View key={opp.playerId} style={styles.opponentRow}>
            <Text style={styles.opponentName}>{opp.username}</Text>
            <Text style={styles.opponentDeck}>{opp.deckSize} cards</Text>
          </View>
        ))}
      </View>

      {/* Score Tracker */}
      <ScoreTracker
        players={[
          {
            playerId: matchSetup.playerId,
            username: 'You',
            deckSize: game.yourDeckSize,
            isYou: true,
          },
          ...game.opponents.map((o) => ({
            playerId: o.playerId,
            username: o.username,
            deckSize: o.deckSize,
            isYou: false,
            eliminated: o.eliminated,
          })),
        ]}
        clashPoolSize={game.clashPoolSize}
        totalCards={totalCards}
      />

      {/* Your Card */}
      <View style={styles.cardSection}>
        {game.yourTopCard ? (
          <GameCard card={game.yourTopCard} size="large" showStats />
        ) : (
          <Text style={styles.noCardText}>No cards remaining</Text>
        )}
      </View>

      {/* Stat Buttons */}
      {game.isYourTurn && game.phase === 'stat_call' && game.yourTopCard && (
        <View style={styles.statButtons}>
          <Text style={styles.callPrompt}>Pick a stat to call:</Text>
          <View style={styles.statGrid}>
            {callableStats.map((stat: StatDefinition) => {
              const value = game.yourTopCard?.stats[stat.key];
              return (
                <TouchableOpacity
                  key={stat.key}
                  style={styles.statButton}
                  onPress={() => handleCallStat(stat.key)}
                >
                  <Text style={styles.statLabel}>{stat.label}</Text>
                  <Text style={styles.statValue}>
                    {value ?? '-'}
                    {stat.unit || ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {!game.isYourTurn && game.phase === 'stat_call' && (
        <View style={styles.waitingContainer}>
          {cpuThinking ? (
            <View style={styles.cpuThinkingPill}>
              <ActivityIndicator size="small" color={theme.colors.accent} />
              <Text style={styles.cpuThinkingText}>CPU IS THINKING…</Text>
            </View>
          ) : (
            <Text style={styles.waitingText}>Opponent is choosing...</Text>
          )}
        </View>
      )}

      {/* Cinematic round-result overlay (same component used by online mode
          for visual parity). */}
      {showComparison && comparisonData && (
        <RoundResultOverlay
          participants={comparisonData.participants}
          statDef={comparisonData.statDef}
          isClash={comparisonData.isClash}
          youWon={comparisonData.youWon}
          isCpuRound={comparisonData.isCpuRound}
          callerLabel="CPU"
          autoAdvanceMs={config.match.roundResultAutoAdvanceMs ?? 5000}
          onNextRound={() => setShowComparison(false)}
        />
      )}

      <DeckViewerModal
        visible={showDeck}
        deck={game.yourDeck}
        stats={callableStats}
        onClose={() => setShowDeck(false)}
      />

      {!introDone && game.matchId && game.roundNumber === 1 && (
        <MatchIntroOverlay
          leftName="YOU"
          rightName={matchSetup.cpuDecks[0]?.username ?? 'CPU'}
          leftWon={game.isYourTurn}
          leftSquad={matchSetup.playerDeck.map((c: any) => c.name ?? c.title ?? '').filter(Boolean)}
          rightSquad={(matchSetup.cpuDecks[0]?.deck ?? []).map((c: any) => c.name ?? c.title ?? '').filter(Boolean)}
          onDone={() => setIntroDone(true)}
        />
      )}
    </View>
  );
}

function createStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.xxl,
      paddingBottom: theme.spacing.md,
    },
    forfeitText: {
      color: theme.colors.error,
      fontSize: theme.fontSize.sm,
      fontWeight: '600',
    },
    headerRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    deckButton: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 4,
      borderRadius: theme.borderRadius.sm,
      borderWidth: 1,
      borderColor: theme.colors.primary,
    },
    deckButtonText: {
      color: theme.colors.primary,
      fontSize: theme.fontSize.xs,
      fontWeight: '900',
      letterSpacing: 0.5,
    },
    roundText: {
      color: theme.colors.text,
      fontSize: theme.fontSize.lg,
      fontWeight: '800',
    },
    opponentSection: {
      paddingHorizontal: theme.spacing.lg,
      marginBottom: theme.spacing.sm,
    },
    opponentRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: theme.spacing.xs,
    },
    opponentName: {
      color: theme.colors.text,
      fontSize: theme.fontSize.md,
      fontWeight: '600',
    },
    opponentDeck: {
      color: theme.colors.textSecondary,
      fontSize: theme.fontSize.sm,
    },
    cardSection: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: theme.spacing.lg,
    },
    noCardText: {
      color: theme.colors.textSecondary,
      fontSize: theme.fontSize.lg,
    },
    statButtons: {
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing.xxl,
    },
    callPrompt: {
      color: theme.colors.accent,
      fontSize: theme.fontSize.md,
      fontWeight: '700',
      textAlign: 'center',
      marginBottom: theme.spacing.md,
    },
    statGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      justifyContent: 'center',
    },
    statButton: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.md,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignItems: 'center',
      minWidth: 80,
    },
    statLabel: {
      color: theme.colors.textSecondary,
      fontSize: theme.fontSize.xs,
      fontWeight: '600',
      textTransform: 'uppercase',
    },
    statValue: {
      color: theme.colors.text,
      fontSize: theme.fontSize.lg,
      fontWeight: '800',
      marginTop: 2,
    },
    waitingContainer: {
      paddingVertical: theme.spacing.xl,
      alignItems: 'center',
    },
    waitingText: {
      color: theme.colors.textSecondary,
      fontSize: theme.fontSize.lg,
      fontStyle: 'italic',
    },
    cpuThinkingPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 20,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    cpuThinkingText: {
      color: theme.colors.text,
      fontSize: 13,
      fontWeight: '900',
      letterSpacing: 2,
    },
  });
}
