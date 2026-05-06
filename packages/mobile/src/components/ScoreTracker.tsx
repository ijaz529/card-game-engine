import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

interface PlayerScore {
  playerId: string;
  username: string;
  deckSize: number;
  isYou: boolean;
  eliminated?: boolean;
}

interface ScoreTrackerProps {
  players: PlayerScore[];
  clashPoolSize: number;
  totalCards: number;
}

export function ScoreTracker({ players, clashPoolSize, totalCards }: ScoreTrackerProps) {
  const theme = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.surface }]}>
      {players.map((player) => (
        <View
          key={player.playerId}
          style={[
            styles.playerRow,
            player.eliminated && styles.eliminated,
          ]}
        >
          <Text
            style={[
              styles.name,
              { color: player.isYou ? theme.colors.accent : theme.colors.text },
              player.eliminated && { color: theme.colors.textSecondary },
            ]}
            numberOfLines={1}
          >
            {player.isYou ? 'You' : player.username}
          </Text>
          <View style={styles.scoreContainer}>
            <Text
              style={[
                styles.score,
                { color: player.isYou ? theme.colors.accent : theme.colors.text },
              ]}
            >
              {player.deckSize}
            </Text>
            <View
              style={[
                styles.bar,
                {
                  width: `${(player.deckSize / totalCards) * 100}%`,
                  backgroundColor: player.isYou
                    ? theme.colors.accent
                    : theme.colors.primary,
                },
              ]}
            />
          </View>
        </View>
      ))}

      {clashPoolSize > 0 && (
        <View style={styles.clashRow}>
          <Text style={[styles.clashLabel, { color: theme.colors.warning }]}>
            Clash Pool
          </Text>
          <Text style={[styles.clashCount, { color: theme.colors.warning }]}>
            {clashPoolSize}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  playerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eliminated: { opacity: 0.4 },
  name: { width: 60, fontSize: 12, fontWeight: '600' },
  scoreContainer: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  score: { fontSize: 16, fontWeight: '800', width: 30, textAlign: 'right' },
  bar: { height: 6, borderRadius: 3 },
  clashRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  clashLabel: { fontSize: 11, fontWeight: '600' },
  clashCount: { fontSize: 14, fontWeight: '800' },
});
