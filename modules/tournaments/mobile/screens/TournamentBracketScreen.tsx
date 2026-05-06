import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import {
  TournamentSlot,
  TournamentMatch,
  TournamentRound,
  TournamentPrize,
} from '@card-game/core';
import { useTheme, useSocket } from '@card-game/mobile';

interface TournamentBracketScreenProps {
  tournamentId: string;
  currentUserId: string;
}

interface BracketData {
  tournamentId: string;
  status: string;
  slots: TournamentSlot[];
  matches: TournamentMatch[];
  prizes: TournamentPrize[];
}

const ROUND_LABELS: Record<TournamentRound, string> = {
  quarter_final: 'Quarter-Finals',
  semi_final: 'Semi-Finals',
  final: 'Final',
};

const ROUND_ORDER: TournamentRound[] = ['quarter_final', 'semi_final', 'final'];

export function TournamentBracketScreen({
  tournamentId,
  currentUserId,
}: TournamentBracketScreenProps) {
  const theme = useTheme();
  const { socket, connected } = useSocket({ namespace: 'tournament' });

  const [bracket, setBracket] = useState<BracketData | null>(null);
  const [loading, setLoading] = useState(true);

  // Subscribe to tournament updates
  useEffect(() => {
    if (!socket || !connected) return;

    socket.emit('tournament:subscribe', { tournamentId });

    const handleBracket = (data: BracketData) => {
      setBracket(data);
      setLoading(false);
    };

    const handleResult = () => {
      // Re-subscribe to get updated bracket
      socket.emit('tournament:subscribe', { tournamentId });
    };

    const handleComplete = () => {
      socket.emit('tournament:subscribe', { tournamentId });
    };

    socket.on('tournament:bracket', handleBracket);
    socket.on('tournament:result', handleResult);
    socket.on('tournament:complete', handleComplete);

    return () => {
      socket.off('tournament:bracket', handleBracket);
      socket.off('tournament:result', handleResult);
      socket.off('tournament:complete', handleComplete);
    };
  }, [socket, connected, tournamentId]);

  const getMatchesByRound = useCallback(
    (round: TournamentRound): TournamentMatch[] => {
      if (!bracket) return [];
      return bracket.matches
        .filter((m) => m.round === round)
        .sort((a, b) => a.matchIndex - b.matchIndex);
    },
    [bracket],
  );

  const isCurrentUser = useCallback(
    (playerId: string | undefined) => playerId === currentUserId,
    [currentUserId],
  );

  const renderPlayer = (
    slot: TournamentSlot | null,
    isWinner: boolean,
    matchCompleted: boolean,
  ) => {
    if (!slot) {
      return (
        <View style={[styles.playerRow, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.tbdText, { color: theme.colors.textSecondary }]}>
            TBD
          </Text>
        </View>
      );
    }

    const highlighted = isCurrentUser(slot.playerId);
    const won = matchCompleted && isWinner;
    const lost = matchCompleted && !isWinner;

    return (
      <View
        style={[
          styles.playerRow,
          {
            backgroundColor: highlighted
              ? theme.colors.primary + '20'
              : theme.colors.surface,
            borderLeftColor: highlighted ? theme.colors.primary : 'transparent',
            borderLeftWidth: highlighted ? 3 : 0,
          },
        ]}
      >
        <View style={styles.playerInfo}>
          {slot.isCpu && (
            <View
              style={[
                styles.cpuBadge,
                { backgroundColor: theme.colors.textSecondary + '30' },
              ]}
            >
              <Text
                style={[styles.cpuBadgeText, { color: theme.colors.textSecondary }]}
              >
                CPU
              </Text>
            </View>
          )}
          <Text
            style={[
              styles.playerName,
              {
                color: lost
                  ? theme.colors.textSecondary
                  : theme.colors.text,
                fontWeight: highlighted ? '700' : '500',
              },
            ]}
            numberOfLines={1}
          >
            {slot.username}
          </Text>
        </View>

        {matchCompleted && (
          <View
            style={[
              styles.resultBadge,
              {
                backgroundColor: won
                  ? theme.colors.success + '20'
                  : theme.colors.error + '20',
              },
            ]}
          >
            <Text
              style={[
                styles.resultText,
                {
                  color: won ? theme.colors.success : theme.colors.error,
                },
              ]}
            >
              {won ? 'W' : 'L'}
            </Text>
          </View>
        )}
      </View>
    );
  };

  const renderMatch = (match: TournamentMatch) => {
    return (
      <View
        key={`${match.round}-${match.matchIndex}`}
        style={[styles.matchCard, { borderColor: theme.colors.border }]}
      >
        {renderPlayer(
          match.player1,
          match.winnerId === match.player1?.playerId,
          match.completed,
        )}
        <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
        {renderPlayer(
          match.player2,
          match.winnerId === match.player2?.playerId,
          match.completed,
        )}
      </View>
    );
  };

  const renderRound = (round: TournamentRound) => {
    const matches = getMatchesByRound(round);
    if (matches.length === 0) return null;

    return (
      <View key={round} style={styles.roundColumn}>
        <Text style={[styles.roundLabel, { color: theme.colors.textSecondary }]}>
          {ROUND_LABELS[round]}
        </Text>
        <View style={styles.matchesColumn}>
          {matches.map((match) => renderMatch(match))}
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!bracket) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.colors.background }]}>
        <Text style={[styles.errorText, { color: theme.colors.textSecondary }]}>
          Tournament not found
        </Text>
      </View>
    );
  }

  // Determine winner for completed tournaments
  const finalMatch = bracket.matches.find(
    (m) => m.round === 'final' && m.completed,
  );
  const champion = finalMatch
    ? bracket.slots.find((s) => s.playerId === finalMatch.winnerId)
    : null;

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
          Tournament Bracket
        </Text>
        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor:
                bracket.status === 'completed'
                  ? theme.colors.success + '20'
                  : theme.colors.accent + '20',
            },
          ]}
        >
          <Text
            style={[
              styles.statusText,
              {
                color:
                  bracket.status === 'completed'
                    ? theme.colors.success
                    : theme.colors.accent,
              },
            ]}
          >
            {bracket.status === 'completed' ? 'Completed' : 'In Progress'}
          </Text>
        </View>
      </View>

      {/* Champion banner */}
      {champion && (
        <View
          style={[
            styles.championBanner,
            { backgroundColor: theme.colors.accent + '15' },
          ]}
        >
          <Text style={[styles.championLabel, { color: theme.colors.accent }]}>
            Champion
          </Text>
          <Text style={[styles.championName, { color: theme.colors.text }]}>
            {champion.username}
          </Text>
        </View>
      )}

      {/* Bracket */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.bracketContainer}
      >
        {ROUND_ORDER.map((round) => renderRound(round))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  championBanner: {
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  championLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 4,
  },
  championName: {
    fontSize: 22,
    fontWeight: '800',
  },
  bracketContainer: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  roundColumn: {
    marginRight: 16,
    minWidth: 180,
  },
  roundLabel: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
    textAlign: 'center',
  },
  matchesColumn: {
    gap: 16,
  },
  matchCard: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  playerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  playerName: {
    fontSize: 14,
    flex: 1,
  },
  cpuBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginRight: 6,
  },
  cpuBadgeText: {
    fontSize: 9,
    fontWeight: '700',
  },
  tbdText: {
    fontSize: 13,
    fontStyle: 'italic',
  },
  divider: {
    height: 1,
  },
  resultBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  resultText: {
    fontSize: 11,
    fontWeight: '800',
  },
  errorText: {
    fontSize: 16,
  },
});
