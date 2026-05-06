import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { StatDefinition } from '@card-game/core';
import { useTheme } from '../theme/ThemeProvider';

interface StatComparisonProps {
  /** Stat that was called */
  statDef: StatDefinition;
  /** Player's stat value */
  playerValue: number;
  /** Opponent's stat value */
  opponentValue: number;
  /** Whether the player won this comparison */
  playerWon: boolean;
  /** Whether it was a clash (tie) */
  isClash: boolean;
  /** Callback when animation completes */
  onComplete?: () => void;
}

export function StatComparison({
  statDef,
  playerValue,
  opponentValue,
  playerWon,
  isClash,
  onComplete,
}: StatComparisonProps) {
  const theme = useTheme();
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 80,
          friction: 8,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(1500),
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => onComplete?.());
  }, []);

  const resultColor = isClash
    ? theme.colors.warning
    : playerWon
      ? theme.colors.success
      : theme.colors.error;

  const resultText = isClash ? 'CLASH!' : playerWon ? 'WIN!' : 'LOSE!';

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: opacityAnim,
          transform: [{ scale: scaleAnim }],
        },
      ]}
    >
      <View style={[styles.overlay, { backgroundColor: resultColor + '20' }]}>
        <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
          {statDef.label}
        </Text>

        <View style={styles.valuesRow}>
          <View style={styles.valueContainer}>
            <Text style={[styles.valueLabel, { color: theme.colors.textSecondary }]}>YOU</Text>
            <Text style={[styles.value, { color: playerWon || isClash ? theme.colors.success : theme.colors.error }]}>
              {playerValue}{statDef.unit || ''}
            </Text>
          </View>

          <Text style={[styles.vs, { color: theme.colors.textSecondary }]}>VS</Text>

          <View style={styles.valueContainer}>
            <Text style={[styles.valueLabel, { color: theme.colors.textSecondary }]}>OPP</Text>
            <Text style={[styles.value, { color: !playerWon && !isClash ? theme.colors.success : theme.colors.error }]}>
              {opponentValue}{statDef.unit || ''}
            </Text>
          </View>
        </View>

        <Text style={[styles.result, { color: resultColor }]}>{resultText}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  overlay: {
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    minWidth: 200,
  },
  statLabel: { fontSize: 14, fontWeight: '600', marginBottom: 12 },
  valuesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  valueContainer: { alignItems: 'center' },
  valueLabel: { fontSize: 10, fontWeight: '500', marginBottom: 4 },
  value: { fontSize: 28, fontWeight: '800' },
  vs: { fontSize: 14, fontWeight: '700' },
  result: { fontSize: 24, fontWeight: '900', marginTop: 16 },
});
