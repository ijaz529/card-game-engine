import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

interface TurnTimerProps {
  /** Total seconds for the timer */
  totalSeconds: number;
  /** Whether the timer is active */
  active: boolean;
  /** Callback when timer reaches zero */
  onTimeout?: () => void;
  /** Size variant */
  size?: 'small' | 'large';
  /**
   * Seconds at or below which the timer shows red + pulses. Default 5.
   * Mirrors wrestle-cards: timer feels calm above this, urgent below.
   */
  urgentThreshold?: number;
}

export function TurnTimer({
  totalSeconds,
  active,
  onTimeout,
  size = 'large',
  urgentThreshold = 5,
}: TurnTimerProps) {
  const theme = useTheme();
  const [remaining, setRemaining] = useState(totalSeconds);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // A 0-second timer means "no timer" — render nothing.
  if (totalSeconds <= 0) return null;

  useEffect(() => {
    setRemaining(totalSeconds);
  }, [totalSeconds, active]);

  useEffect(() => {
    if (!active) return;

    const interval = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onTimeout?.();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [active, totalSeconds]);

  // Continuous pulse loop while in the urgent window
  useEffect(() => {
    if (!(remaining <= urgentThreshold && remaining > 0 && active)) {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.18, duration: 500, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [remaining, urgentThreshold, active, pulseAnim]);

  const isLow = remaining <= urgentThreshold;
  const color = isLow ? theme.colors.error : theme.colors.text;
  const fontSize = size === 'small' ? 16 : 32;

  return (
    <Animated.View style={[styles.container, { transform: [{ scale: pulseAnim }] }]}>
      <Text style={[styles.timer, { color, fontSize }]}>{remaining}</Text>
      {size === 'large' && (
        <Text style={[styles.label, { color: theme.colors.textSecondary }]}>seconds</Text>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center' },
  timer: { fontWeight: '900', fontVariant: ['tabular-nums'] },
  label: { fontSize: 10, marginTop: 2 },
});
