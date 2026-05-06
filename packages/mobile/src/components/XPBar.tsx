import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { calculateLevel, xpProgress, xpRequiredForLevel } from '@card-game/core';
import { useTheme } from '../theme/ThemeProvider';
import { useGameConfig } from '../providers/GameConfigProvider';

interface XPBarProps {
  totalXp: number;
  showLevel?: boolean;
  height?: number;
}

export function XPBar({ totalXp, showLevel = true, height = 8 }: XPBarProps) {
  const theme = useTheme();
  const config = useGameConfig();
  const xpPerLevel = config.progression?.xpPerLevel || 1000;

  const level = calculateLevel(totalXp, xpPerLevel);
  const progress = xpProgress(totalXp, xpPerLevel);
  const nextLevelXp = xpRequiredForLevel(level + 1, xpPerLevel);

  return (
    <View style={styles.container}>
      {showLevel && (
        <View style={styles.levelRow}>
          <Text style={[styles.level, { color: theme.colors.accent }]}>LVL {level}</Text>
          <Text style={[styles.xpText, { color: theme.colors.textSecondary }]}>
            {totalXp} / {nextLevelXp} XP
          </Text>
        </View>
      )}
      <View style={[styles.track, { height, backgroundColor: theme.colors.surface }]}>
        <View
          style={[
            styles.fill,
            {
              height,
              width: `${Math.min(progress * 100, 100)}%`,
              backgroundColor: theme.colors.accent,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 4 },
  levelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  level: { fontSize: 13, fontWeight: '800' },
  xpText: { fontSize: 11 },
  track: { borderRadius: 999, overflow: 'hidden' },
  fill: { borderRadius: 999 },
});
