import React, { useEffect, useRef, useCallback, useState } from 'react';
import {
  View, Text, Image, TouchableOpacity, StyleSheet, Animated, Dimensions,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import type { StatDefinition } from '@card-game/core';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface RoundResultParticipant {
  /** Display name shown under the card thumbnail (e.g. "Apple", "Hulk Hogan"). */
  cardName: string;
  /** URI for the card thumbnail. http(s)://, file://, or a require() resolvable string. */
  cardImage: string;
  /** The stat value for this participant. */
  value: number;
  /** Short label shown under the name (e.g. "YOU", "CPU", "PLAYER 2"). */
  label: string;
  /** Whether this participant is the local player. The label colours differently. */
  isYou: boolean;
  /** Whether this participant won the round. (false for clashes and losers.) */
  isWinner: boolean;
}

interface Props {
  /** All players who took part in the round. 2-4 participants supported. */
  participants: RoundResultParticipant[];
  /** Definition of the called stat (for label + unit). */
  statDef: StatDefinition;
  /** True when the round was a tie. */
  isClash: boolean;
  /**
   * Did the local player win? `true` = player won, `false` = player lost,
   * `null` = clash or player didn't participate (e.g. multi-player sit-out).
   */
  youWon: boolean | null;
  /** True when the CPU was the caller for this round (changes banner subtitle). */
  isCpuRound: boolean;
  /** Display label for the caller, only shown when isCpuRound. */
  callerLabel?: string;
  /** Auto-advance delay in ms. Default 4000. Pass 0 to disable auto-advance. */
  autoAdvanceMs?: number;
  /** Called when the overlay dismisses (auto-advance fires or NEXT ROUND tapped). */
  onNextRound: () => void;
}

/**
 * Cinematic full-screen round-result overlay for a stat-comparison card game.
 * Shows the played cards side-by-side, the stat values with colour-coded
 * winner highlighting, a gradient YOU WIN/LOSE/CLASH banner, and a NEXT ROUND
 * button with a countdown. Auto-advances after `autoAdvanceMs` (default 4s).
 *
 * The overlay is presentational — it does not advance the game state itself.
 * The host screen receives `onNextRound` and decides what happens next
 * (e.g. trigger a CPU turn).
 */
export function RoundResultOverlay({
  participants, statDef, isClash, youWon, isCpuRound, callerLabel,
  autoAdvanceMs = 4000, onNextRound,
}: Props) {
  const count = participants.length;
  const cardWidth = count <= 2 ? SCREEN_WIDTH * 0.36
    : count === 3 ? SCREEN_WIDTH * 0.28
      : (SCREEN_WIDTH - 60) / 2;
  const cardHeight = cardWidth * (4 / 3);

  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const cardsOpacity = useRef(new Animated.Value(0)).current;
  const statScale = useRef(new Animated.Value(0)).current;
  const resultScale = useRef(new Animated.Value(0)).current;
  const buttonOpacity = useRef(new Animated.Value(0)).current;
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const dismissed = useRef(false);
  const initialCountdown = Math.max(0, Math.floor(autoAdvanceMs / 1000));
  const [countdown, setCountdown] = useState(initialCountdown);

  useEffect(() => {
    backdropOpacity.setValue(0);
    cardsOpacity.setValue(0);
    statScale.setValue(0);
    resultScale.setValue(0);
    buttonOpacity.setValue(0);

    Animated.sequence([
      Animated.timing(backdropOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.timing(cardsOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.delay(200),
      Animated.spring(statScale, { toValue: 1, friction: 7, tension: 80, useNativeDriver: true }),
      Animated.spring(resultScale, { toValue: 1, friction: 5, tension: 100, useNativeDriver: true }),
      Animated.delay(200),
      Animated.timing(buttonOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
    ]).start(() => {
      if (autoAdvanceMs <= 0) return;
      let remaining = initialCountdown;
      countdownRef.current = setInterval(() => {
        remaining -= 1;
        setCountdown(Math.max(0, remaining));
        if (remaining <= 0 && countdownRef.current) clearInterval(countdownRef.current);
      }, 1000);
      autoTimerRef.current = setTimeout(() => {
        if (!dismissed.current) {
          dismissed.current = true;
          if (countdownRef.current) clearInterval(countdownRef.current);
          Animated.parallel([
            Animated.timing(backdropOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
            Animated.timing(cardsOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
            Animated.timing(resultScale, { toValue: 0, duration: 200, useNativeDriver: true }),
            Animated.timing(buttonOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
          ]).start(() => onNextRound());
        }
      }, autoAdvanceMs);
    });

    return () => {
      if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
    // We only want to set up timers once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDismiss = useCallback(() => {
    if (dismissed.current) return;
    dismissed.current = true;
    if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
    Animated.parallel([
      Animated.timing(backdropOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
      Animated.timing(cardsOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(resultScale, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(buttonOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => onNextRound());
  }, [onNextRound, backdropOpacity, cardsOpacity, resultScale, buttonOpacity]);

  const resultColors: [string, string, string] = isClash
    ? ['#E65100', '#FF9800', '#FFA726']
    : youWon === true
      ? ['#2E7D32', '#4CAF50', '#66BB6A']
      : youWon === false
        ? ['#C62828', '#F44336', '#EF5350']
        : ['#37474F', '#546E7A', '#607D8B'];

  const resultText = isClash ? 'CLASH!'
    : youWon === true ? 'YOU WIN!'
      : youWon === false ? 'YOU LOSE!'
        : 'SITTING OUT';

  const unit = statDef.unit ?? '';

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]} />

      <View style={styles.content}>
        <Animated.View style={[count >= 4 ? styles.cardsGrid : styles.cardsRow, { opacity: cardsOpacity }]}>
          {participants.map((p, i) => (
            <View key={i} style={[styles.cardContainer, { width: cardWidth }]}>
              <View style={[styles.cardInner, { width: cardWidth, height: cardHeight }]}>
                <Image source={{ uri: p.cardImage }} style={styles.cardImage} resizeMode="cover" />
              </View>
              <Text style={[styles.cardName, count > 2 && { fontSize: 12 }]} numberOfLines={1}>
                {p.cardName}
              </Text>
              <Text style={[styles.cardLabel, p.isYou && styles.cardLabelYou]}>{p.label}</Text>
            </View>
          ))}
        </Animated.View>

        <Animated.View
          style={[styles.statComparison, { opacity: cardsOpacity, transform: [{ scale: statScale }] }]}>
          <Text style={styles.statLabel}>{statDef.label}</Text>
          <View style={count >= 4 ? styles.valuesGrid : styles.valuesRow}>
            {participants.map((p, i) => {
              const color = isClash
                ? '#FF9800'
                : p.isWinner ? '#4CAF50' : '#F44336';
              return (
                <View key={i} style={styles.valueBox}>
                  <Text
                    style={[
                      styles.statValue,
                      { color },
                      p.isWinner && styles.statValueWinner,
                      count > 2 && { fontSize: 26 },
                    ]}>
                    {p.value}{unit}
                  </Text>
                  <Text style={styles.valueLabel} numberOfLines={1}>{p.label}</Text>
                </View>
              );
            })}
          </View>
        </Animated.View>

        <Animated.View style={[styles.resultBannerContainer, { transform: [{ scale: resultScale }] }]}>
          <View style={styles.resultBanner}>
            <LinearGradient
              colors={resultColors}
              style={StyleSheet.absoluteFill}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            />
            <Text style={styles.resultText}>{resultText}</Text>
            {isCpuRound && callerLabel && (
              <Text style={styles.cpuCalledText}>
                {callerLabel} called {statDef.label}
              </Text>
            )}
          </View>
        </Animated.View>

        {autoAdvanceMs > 0 && (
          <Animated.View style={[styles.buttonContainer, { opacity: buttonOpacity }]}>
            <TouchableOpacity style={styles.nextRoundButton} onPress={handleDismiss} activeOpacity={0.8}>
              <Text style={styles.nextRoundText}>
                NEXT ROUND{countdown > 0 ? `  (${countdown})` : ''}
              </Text>
            </TouchableOpacity>
          </Animated.View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 50 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(8,8,12,0.93)' },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16, paddingTop: 80, paddingBottom: 40 },

  cardsRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', marginBottom: 16, gap: 12 },
  cardsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginBottom: 16, gap: 12 },
  cardContainer: { alignItems: 'center' },
  cardInner: { borderRadius: 12, overflow: 'hidden', backgroundColor: '#1B1B1B' },
  cardImage: { width: '100%', height: '100%' },
  cardName: { color: '#FFFFFF', fontSize: 14, fontWeight: '800', marginTop: 8, textAlign: 'center', letterSpacing: 0.5 },
  cardLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 11, fontWeight: '700', marginTop: 2, letterSpacing: 1 },
  cardLabelYou: { color: '#4CAF50' },

  statComparison: { marginBottom: 16, width: '100%', alignItems: 'center' },
  statLabel: { color: '#FFB300', fontSize: 16, fontWeight: '900', letterSpacing: 2, marginBottom: 8, textTransform: 'uppercase' },
  valuesRow: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
  valuesGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
  valueBox: { alignItems: 'center', minWidth: 60 },
  statValue: { fontSize: 32, fontWeight: '900', letterSpacing: 1 },
  statValueWinner: {
    textShadowColor: 'rgba(76,175,80,0.85)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 14,
  },
  valueLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: '700', marginTop: 2 },

  resultBannerContainer: { width: '100%', marginBottom: 24 },
  resultBanner: { width: '100%', height: 76, alignItems: 'center', justifyContent: 'center', borderRadius: 14, overflow: 'hidden' },
  resultText: { color: '#FFFFFF', fontSize: 28, fontWeight: '900', letterSpacing: 4, textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 6 },
  cpuCalledText: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600', marginTop: 4, fontStyle: 'italic' },

  buttonContainer: { marginTop: 8 },
  nextRoundButton: {
    backgroundColor: 'rgba(255,255,255,0.10)',
    paddingHorizontal: 32, paddingVertical: 14,
    borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.30)',
  },
  nextRoundText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', letterSpacing: 1.5 },
});
