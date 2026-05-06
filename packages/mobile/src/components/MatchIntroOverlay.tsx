import React, { useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, Animated, Easing, Dimensions,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface Props {
  /** Left side display name (typically the local player). */
  leftName: string;
  /** Right side display name (typically the opponent). */
  rightName: string;
  /** `true` if the left side won the toss (calls first). */
  leftWon: boolean;
  /** Optional subtitle under "COIN TOSS" — e.g. "Test · 1v1". */
  formatLabel?: string;
  /** Glyph rendered on the coin. Defaults to "🏆". Cricket overrides to "🏏". */
  coinGlyph?: string;
  /**
   * Optional left-side squad / batting order. If provided, the panel renders
   * a numbered list cricket-scorecard style with the first entry marked `(C)`.
   * Truncated to first 5 names.
   */
  leftSquad?: string[];
  /** Optional right-side squad — same rules as `leftSquad`. */
  rightSquad?: string[];
  /** Fired after the auto-dismiss animation ends; parent unmounts on this. */
  onDone: () => void;
}

const SQUAD_LIMIT = 5;

function renderSquad(squad: string[] | undefined, color: string) {
  if (!squad || squad.length === 0) return null;
  return squad.slice(0, SQUAD_LIMIT).map((name, i) => (
    <Text key={i} style={[squadStyles.row, { color }]} numberOfLines={1}>
      {`${i + 1}. ${name}${i === 0 ? '  (C)' : ''}`}
    </Text>
  ));
}

const squadStyles = StyleSheet.create({
  row: { fontSize: 11, fontWeight: '700', letterSpacing: 0.3, marginTop: 2, textAlign: 'center' },
});

const COIN_SPIN_MS = 2400;
const COIN_SETTLE_MS = 350;
const REVEAL_DELAY_MS = 250;
const HOLD_MS = 1500;
const TOTAL_MS = 600 + COIN_SPIN_MS + COIN_SETTLE_MS + REVEAL_DELAY_MS + HOLD_MS + 500;

/**
 * Cinematic match intro: two-team layout + coin-flip animation reveals
 * who calls first. Auto-runs once on mount; parent should mount this
 * conditionally (e.g. on round 1 only) and unmount on `onDone`.
 *
 * Drop-in for any game built on the framework — no game-specific data
 * needed beyond name strings and which side won.
 */
export function MatchIntroOverlay({ leftName, rightName, leftWon, formatLabel, coinGlyph = '🏆', leftSquad, rightSquad, onDone }: Props) {
  const theme = useTheme();
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const leftSlide = useRef(new Animated.Value(-SCREEN_WIDTH)).current;
  const rightSlide = useRef(new Animated.Value(SCREEN_WIDTH)).current;
  const coinRotate = useRef(new Animated.Value(0)).current;
  const coinScale = useRef(new Animated.Value(0)).current;
  const winnerGlow = useRef(new Animated.Value(0)).current;
  const banner = useRef(new Animated.Value(0)).current;
  const exitOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(backdropOpacity, { toValue: 1, duration: 250, useNativeDriver: true }),
        Animated.spring(leftSlide,  { toValue: 0, friction: 8, tension: 50, useNativeDriver: true }),
        Animated.spring(rightSlide, { toValue: 0, friction: 8, tension: 50, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.spring(coinScale, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }),
        Animated.timing(coinRotate, {
          toValue: 1, duration: COIN_SPIN_MS,
          easing: Easing.out(Easing.cubic), useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.timing(coinScale, { toValue: 1.25, duration: 180, useNativeDriver: true }),
        Animated.spring(coinScale, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
      ]),
      Animated.delay(REVEAL_DELAY_MS),
      Animated.parallel([
        Animated.timing(winnerGlow, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.spring(banner, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }),
      ]),
      Animated.delay(HOLD_MS),
      Animated.timing(exitOpacity, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start(() => onDone());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const spin = coinRotate.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '1080deg'] });
  const leftPanelGlow = winnerGlow.interpolate({
    inputRange: [0, 1],
    outputRange: leftWon ? ['rgba(76,175,80,0)', 'rgba(76,175,80,0.45)'] : ['rgba(0,0,0,0)', 'rgba(0,0,0,0)'],
  });
  const rightPanelGlow = winnerGlow.interpolate({
    inputRange: [0, 1],
    outputRange: !leftWon ? ['rgba(76,175,80,0)', 'rgba(76,175,80,0.45)'] : ['rgba(0,0,0,0)', 'rgba(0,0,0,0)'],
  });

  return (
    <Animated.View pointerEvents="none" style={[styles.overlay, { opacity: exitOpacity }]}>
      <Animated.View
        style={[StyleSheet.absoluteFill, { opacity: backdropOpacity, backgroundColor: theme.colors.background }]}
      />

      <View style={styles.titleBlock}>
        <Text style={[styles.title, { color: theme.colors.accent }]}>COIN TOSS</Text>
        {formatLabel ? <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>{formatLabel}</Text> : null}
      </View>

      <View style={styles.matchup}>
        <Animated.View
          style={[
            styles.side,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, transform: [{ translateX: leftSlide }] },
          ]}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: leftPanelGlow }]} />
          <Text style={[styles.sideLabel, { color: theme.colors.textSecondary }]}>YOU</Text>
          <Text style={[styles.sideName, { color: theme.colors.text }]} numberOfLines={2}>{leftName}</Text>
          {renderSquad(leftSquad, theme.colors.textSecondary)}
        </Animated.View>

        <View style={styles.versusCol}>
          <Animated.View style={[styles.coin, { transform: [{ scale: coinScale }, { rotateY: spin }] }]}>
            <View style={[styles.coinFace, { backgroundColor: '#FFD700', borderColor: '#7A6500' }]}>
              <Text style={styles.coinGlyph}>{coinGlyph}</Text>
            </View>
          </Animated.View>
          <Text style={[styles.vsText, { color: theme.colors.textSecondary }]}>VS</Text>
        </View>

        <Animated.View
          style={[
            styles.side,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, transform: [{ translateX: rightSlide }] },
          ]}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: rightPanelGlow }]} />
          <Text style={[styles.sideLabel, { color: theme.colors.textSecondary }]}>OPP</Text>
          <Text style={[styles.sideName, { color: theme.colors.text }]} numberOfLines={2}>{rightName}</Text>
          {renderSquad(rightSquad, theme.colors.textSecondary)}
        </Animated.View>
      </View>

      <Animated.View style={[styles.banner, { transform: [{ scale: banner }], opacity: banner }]}>
        <View style={[styles.bannerInner, { backgroundColor: theme.colors.success ?? '#2E7D32' }]}>
          <Text style={styles.bannerWinner}>{leftWon ? leftName : rightName}</Text>
          <Text style={styles.bannerSub}>WINS THE TOSS · CALLS FIRST</Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

export const MATCH_INTRO_TOTAL_MS = TOTAL_MS;

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 100, justifyContent: 'center', alignItems: 'center' },
  titleBlock: { position: 'absolute', top: 80, alignItems: 'center' },
  title: { fontSize: 26, fontWeight: '900', letterSpacing: 4 },
  subtitle: { fontSize: 12, fontWeight: '700', letterSpacing: 2, marginTop: 4 },
  matchup: { flexDirection: 'row', alignItems: 'center', width: '100%', paddingHorizontal: 12 },
  side: {
    flex: 1, paddingVertical: 32, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  sideLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 2, marginBottom: 6 },
  sideName: { fontSize: 18, fontWeight: '900', textAlign: 'center', lineHeight: 22 },
  versusCol: { width: 96, alignItems: 'center' },
  coin: {
    width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#FFD700', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.6,
    shadowRadius: 14, elevation: 12,
  },
  coinFace: {
    width: 72, height: 72, borderRadius: 36, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  coinGlyph: { fontSize: 32 },
  vsText: { fontSize: 13, fontWeight: '900', letterSpacing: 3, marginTop: 10 },
  banner: { position: 'absolute', bottom: 100, paddingHorizontal: 24, width: '88%' },
  bannerInner: { paddingVertical: 14, paddingHorizontal: 18, borderRadius: 14, alignItems: 'center' },
  bannerWinner: {
    color: '#FFFFFF', fontSize: 22, fontWeight: '900', letterSpacing: 1,
    textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4,
  },
  bannerSub: {
    color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '800',
    letterSpacing: 2, marginTop: 4,
  },
});
