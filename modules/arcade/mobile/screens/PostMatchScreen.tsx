import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { MatchRewards } from '@card-game/core';
import { useTheme, useGameConfig, XPBar } from '@card-game/mobile';

interface PostMatchScreenProps {
  result: 'win' | 'loss' | 'draw';
  rewards: MatchRewards | null;
  /** Player's total XP (after rewards applied) */
  totalXp: number;
  onPlayAgain: () => void;
  onGoHome: () => void;
}

export function PostMatchScreen({
  result,
  rewards,
  totalXp,
  onPlayAgain,
  onGoHome,
}: PostMatchScreenProps) {
  const theme = useTheme();
  const config = useGameConfig();
  const styles = createStyles(theme);

  const resultLabel =
    result === 'win' ? 'Victory!' : result === 'loss' ? 'Defeat' : 'Draw';

  const resultColor =
    result === 'win'
      ? theme.colors.success
      : result === 'loss'
        ? theme.colors.error
        : theme.colors.warning;

  const currencyName = config.economy?.currency?.name || 'Coins';

  return (
    <View style={styles.container}>
      {/* Result Banner */}
      <View style={styles.resultSection}>
        <Text style={[styles.resultText, { color: resultColor }]}>
          {resultLabel}
        </Text>
      </View>

      {/* Rewards Breakdown */}
      {rewards && (
        <View style={styles.rewardsSection}>
          <Text style={styles.rewardsTitle}>Rewards</Text>

          <View style={styles.rewardRow}>
            <Text style={styles.rewardLabel}>XP Earned</Text>
            <Text style={[styles.rewardValue, { color: theme.colors.accent }]}>
              +{rewards.xp}
            </Text>
          </View>

          <View style={styles.rewardRow}>
            <Text style={styles.rewardLabel}>{currencyName} Earned</Text>
            <Text style={[styles.rewardValue, { color: theme.colors.accent }]}>
              +{rewards.coins}
            </Text>
          </View>

          {Object.entries(rewards.bonuses).map(([key, value]) => (
            <View key={key} style={styles.rewardRow}>
              <Text style={styles.rewardLabel}>
                {key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase())}
              </Text>
              <Text style={[styles.rewardValue, { color: theme.colors.warning }]}>
                +{value}
              </Text>
            </View>
          ))}

          <View style={styles.rewardRow}>
            <Text style={styles.rewardLabel}>Match Duration</Text>
            <Text style={styles.rewardValueMuted}>
              {formatDuration(rewards.matchDuration)}
            </Text>
          </View>
        </View>
      )}

      {/* XP Progress */}
      <View style={styles.xpSection}>
        <XPBar totalXp={totalXp} showLevel />
      </View>

      {/* Actions */}
      <View style={styles.actions}>
        <TouchableOpacity style={styles.playAgainButton} onPress={onPlayAgain}>
          <Text style={styles.playAgainText}>Play Again</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.homeButton} onPress={onGoHome}>
          <Text style={styles.homeButtonText}>Home</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

function createStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
      paddingHorizontal: theme.spacing.xl,
      paddingTop: theme.spacing.xxl * 2,
    },
    resultSection: {
      alignItems: 'center',
      marginBottom: theme.spacing.xxl,
    },
    resultText: {
      fontSize: 48,
      fontWeight: '900',
      fontFamily: theme.fonts.heading,
    },
    rewardsSection: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.lg,
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
    },
    rewardsTitle: {
      fontSize: theme.fontSize.lg,
      fontWeight: '800',
      color: theme.colors.text,
      marginBottom: theme.spacing.sm,
    },
    rewardRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    rewardLabel: {
      fontSize: theme.fontSize.md,
      color: theme.colors.textSecondary,
    },
    rewardValue: {
      fontSize: theme.fontSize.lg,
      fontWeight: '800',
    },
    rewardValueMuted: {
      fontSize: theme.fontSize.md,
      color: theme.colors.textSecondary,
      fontWeight: '600',
    },
    xpSection: {
      marginTop: theme.spacing.xl,
    },
    actions: {
      marginTop: theme.spacing.xxl,
      gap: theme.spacing.md,
    },
    playAgainButton: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.lg,
      paddingVertical: theme.spacing.lg,
      alignItems: 'center',
    },
    playAgainText: {
      color: theme.colors.textInverse,
      fontSize: theme.fontSize.xl,
      fontWeight: '800',
    },
    homeButton: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.lg,
      paddingVertical: theme.spacing.lg,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    homeButtonText: {
      color: theme.colors.text,
      fontSize: theme.fontSize.lg,
      fontWeight: '600',
    },
  });
}
