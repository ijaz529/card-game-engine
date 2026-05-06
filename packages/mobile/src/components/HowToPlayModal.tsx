import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Dimensions,
  ScrollView,
  Animated,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

const { width: SCREEN_W } = Dimensions.get('window');

interface Props {
  visible: boolean;
  /** Ordered slide content. Each entry is a full-screen page in the tutorial. */
  slides: React.ReactNode[];
  /** Optional final "ready" slide; replaces the default if provided. */
  finalSlide?: React.ReactNode;
  /** Label for the action button on the final slide. Defaults to "LET'S PLAY". */
  finalCtaLabel?: string;
  /** Title text shown on the default final slide. Defaults to "READY?". */
  finalSlideTitle?: string;
  onClose: () => void;
}

/**
 * Multi-slide horizontal tutorial modal — paged horizontal scroll, dot
 * indicators, NEXT button, Skip in top-right, ending CTA on the last slide.
 *
 * Slides themselves are passed in as ReactNodes so each game can render its
 * own pedagogy (welcome screen, demo animation, game modes, etc.). The chrome
 * — paging, indicators, persistence — is shared.
 *
 * Persistence is the caller's responsibility: see `useHowToPlay()` for a
 * matching hook that wires AsyncStorage flag-based first-visit auto-show.
 */
export function HowToPlayModal({
  visible,
  slides,
  finalSlide,
  finalCtaLabel = "LET'S PLAY",
  finalSlideTitle = 'READY?',
  onClose,
}: Props) {
  const theme = useTheme();
  const [page, setPage] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const buttonScale = useRef(new Animated.Value(1)).current;

  // Total includes either the caller-provided final slide or the built-in one.
  const totalPages = slides.length + 1;
  const lastIndex = totalPages - 1;

  // Reset scroll position whenever the modal opens.
  useEffect(() => {
    if (visible) {
      setPage(0);
      scrollRef.current?.scrollTo({ x: 0, animated: false });
    }
  }, [visible]);

  // Pulse the LET'S PLAY button on the final slide.
  useEffect(() => {
    if (page === lastIndex) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(buttonScale, { toValue: 1.05, duration: 600, useNativeDriver: true }),
          Animated.timing(buttonScale, { toValue: 1, duration: 600, useNativeDriver: true }),
        ]),
      );
      loop.start();
      return () => loop.stop();
    }
    buttonScale.setValue(1);
    return undefined;
  }, [page, lastIndex, buttonScale]);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const newPage = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
    if (newPage !== page) setPage(newPage);
  };

  const goNext = () => {
    if (page < lastIndex) {
      const next = page + 1;
      scrollRef.current?.scrollTo({ x: next * SCREEN_W, animated: true });
      setPage(next);
    }
  };

  const styles = createStyles(theme);

  const defaultFinal = (
    <View style={styles.page}>
      <Text style={styles.heroTitleAccent}>{finalSlideTitle}</Text>
      <Animated.View style={{ transform: [{ scale: buttonScale }], width: '80%', marginTop: 40 }}>
        <TouchableOpacity onPress={onClose} activeOpacity={0.85} style={styles.letsGoButton}>
          <Text style={styles.letsGoText}>{finalCtaLabel}</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent transparent={false}>
      <View style={styles.modalRoot}>
        <TouchableOpacity style={styles.skipBtn} onPress={onClose}>
          <Text style={styles.skipText}>SKIP</Text>
        </TouchableOpacity>

        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={handleScroll}
          scrollEventThrottle={16}>
          {slides.map((slide, i) => (
            <View key={i} style={styles.slideContainer}>{slide}</View>
          ))}
          <View style={styles.slideContainer}>{finalSlide ?? defaultFinal}</View>
        </ScrollView>

        <View style={styles.dots}>
          {Array.from({ length: totalPages }).map((_, i) => (
            <View key={i} style={[styles.dot, i === page && styles.dotActive]} />
          ))}
        </View>

        {page < lastIndex && (
          <View style={styles.nextContainer}>
            <TouchableOpacity onPress={goNext} activeOpacity={0.8} style={styles.nextButton}>
              <Text style={styles.nextText}>NEXT</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </Modal>
  );
}

function createStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    modalRoot: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    skipBtn: {
      position: 'absolute',
      top: 60,
      right: theme.spacing.lg,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      zIndex: 10,
    },
    skipText: {
      color: theme.colors.textSecondary,
      fontSize: theme.fontSize.sm,
      fontWeight: '700',
      letterSpacing: 2,
    },
    slideContainer: { width: SCREEN_W },
    page: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: theme.spacing.xxl,
    },
    heroTitleAccent: {
      fontSize: 44,
      fontWeight: '900',
      color: theme.colors.primary,
      letterSpacing: 3,
      textAlign: 'center',
    },
    letsGoButton: {
      backgroundColor: theme.colors.primary,
      height: 72,
      paddingHorizontal: theme.spacing.lg,
      borderRadius: theme.borderRadius.lg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    letsGoText: {
      fontSize: theme.fontSize.xxl,
      lineHeight: 28,
      fontWeight: '900',
      color: theme.colors.textInverse,
      letterSpacing: 4,
      textAlign: 'center',
      includeFontPadding: false,
    },
    dots: {
      position: 'absolute',
      bottom: 110,
      left: 0,
      right: 0,
      flexDirection: 'row',
      justifyContent: 'center',
      gap: theme.spacing.sm,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.colors.textSecondary,
      opacity: 0.4,
    },
    dotActive: {
      backgroundColor: theme.colors.primary,
      width: 24,
      opacity: 1,
    },
    nextContainer: {
      position: 'absolute',
      bottom: 40,
      left: 0,
      right: 0,
      alignItems: 'center',
    },
    nextButton: {
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.primary,
      borderRadius: theme.borderRadius.round,
      paddingHorizontal: 48,
      paddingVertical: theme.spacing.md,
    },
    nextText: {
      fontSize: theme.fontSize.md,
      fontWeight: '900',
      color: theme.colors.primary,
      letterSpacing: 2,
    },
  });
}
