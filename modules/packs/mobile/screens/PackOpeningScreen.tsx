import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
} from 'react-native';
import {
  useTheme,
  GameCard,
  AppTheme,
} from '@card-game/mobile';
import { Card } from '@card-game/core';

interface PackOpeningScreenProps {
  cards: Card[];
  packName?: string;
  onComplete: () => void;
}

export function PackOpeningScreen({
  cards,
  packName = 'Pack',
  onComplete,
}: PackOpeningScreenProps) {
  const theme = useTheme();
  const styles = createStyles(theme);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isRevealed, setIsRevealed] = useState(false);
  const [showSummary, setShowSummary] = useState(false);

  const flipAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.7)).current;
  const sparkleAnim = useRef(new Animated.Value(0)).current;

  const currentCard = cards[currentIndex];
  const remaining = cards.length - currentIndex - 1;

  const playRevealAnimation = useCallback(() => {
    flipAnim.setValue(0);
    scaleAnim.setValue(0.7);
    sparkleAnim.setValue(0);

    Animated.sequence([
      // Scale up and flip
      Animated.parallel([
        Animated.timing(flipAnim, {
          toValue: 1,
          duration: 500,
          easing: Easing.out(Easing.back(1.2)),
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 4,
          tension: 60,
          useNativeDriver: true,
        }),
      ]),
      // Sparkle effect for high-rated cards
      Animated.timing(sparkleAnim, {
        toValue: 1,
        duration: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [flipAnim, scaleAnim, sparkleAnim]);

  useEffect(() => {
    if (!showSummary) {
      // Small delay before auto-reveal
      const timer = setTimeout(() => {
        setIsRevealed(true);
        playRevealAnimation();
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [currentIndex, showSummary, playRevealAnimation]);

  const handleNext = useCallback(() => {
    if (remaining > 0) {
      setIsRevealed(false);
      setCurrentIndex((prev) => prev + 1);
    } else {
      setShowSummary(true);
    }
  }, [remaining]);

  const rotateY = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['90deg', '0deg'],
  });

  const sparkleOpacity = sparkleAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 1, 0.6],
  });

  const sparkleScale = sparkleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.5, 1.3],
  });

  // ─── Summary View ───
  if (showSummary) {
    // Sort by star rating descending for summary
    const sortedCards = [...cards].sort(
      (a, b) => b.starRating - a.starRating,
    );

    const bestCard = sortedCards[0];
    const avgRating =
      cards.reduce((sum, c) => sum + c.starRating, 0) / cards.length;

    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.summaryTitle}>Pack Summary</Text>
        <Text style={styles.summarySubtitle}>
          {cards.length} cards from {packName}
        </Text>

        {/* Best Card Highlight */}
        {bestCard && (
          <View style={styles.bestCardContainer}>
            <Text style={styles.bestCardLabel}>Best Pull</Text>
            <GameCard card={bestCard} size="medium" showStats={false} />
            <Text style={styles.bestCardName}>{bestCard.name}</Text>
            <Text style={styles.bestCardStars}>
              {'*'.repeat(bestCard.starRating)}
            </Text>
          </View>
        )}

        {/* Stats */}
        <View style={styles.summaryStats}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{cards.length}</Text>
            <Text style={styles.statLabel}>Cards</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{avgRating.toFixed(1)}</Text>
            <Text style={styles.statLabel}>Avg Rating</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{bestCard?.starRating ?? 0}</Text>
            <Text style={styles.statLabel}>Best Star</Text>
          </View>
        </View>

        {/* All Cards Mini Grid */}
        <View style={styles.miniGrid}>
          {sortedCards.map((card) => (
            <View key={card.cardId} style={styles.miniCard}>
              <GameCard card={card} size="small" showStats={false} />
            </View>
          ))}
        </View>

        <TouchableOpacity
          style={styles.doneButton}
          onPress={onComplete}
          activeOpacity={0.8}
        >
          <Text style={styles.doneButtonText}>Done</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ─── Card Reveal View ───
  return (
    <View style={[styles.container, styles.centered]}>
      {/* Pack Name & Progress */}
      <Text style={styles.packTitle}>{packName}</Text>
      <Text style={styles.progress}>
        Card {currentIndex + 1} of {cards.length}
      </Text>

      {/* Progress Dots */}
      <View style={styles.progressDots}>
        {cards.map((_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              i <= currentIndex && styles.dotActive,
              i === currentIndex && styles.dotCurrent,
            ]}
          />
        ))}
      </View>

      {/* Card Display */}
      <View style={styles.cardContainer}>
        {isRevealed && currentCard ? (
          <Animated.View
            style={[
              styles.revealWrapper,
              {
                transform: [
                  { perspective: 1000 },
                  { rotateY },
                  { scale: scaleAnim },
                ],
              },
            ]}
          >
            {/* Sparkle overlay for high-rated cards */}
            {currentCard.starRating >= 4 && (
              <Animated.View
                style={[
                  styles.sparkleOverlay,
                  {
                    opacity: sparkleOpacity,
                    transform: [{ scale: sparkleScale }],
                  },
                ]}
              >
                <Text style={styles.sparkleText}>{'*'}</Text>
              </Animated.View>
            )}
            <GameCard card={currentCard} size="large" showStats />
          </Animated.View>
        ) : (
          <View style={styles.faceDownCard}>
            <Text style={styles.faceDownText}>?</Text>
            <Text style={styles.tapHint}>Revealing...</Text>
          </View>
        )}
      </View>

      {/* Star Rating Display */}
      {isRevealed && currentCard && (
        <View style={styles.ratingDisplay}>
          <Text style={styles.ratingStars}>
            {'*'.repeat(currentCard.starRating)}
          </Text>
          <Text style={styles.cardNameDisplay}>{currentCard.name}</Text>
        </View>
      )}

      {/* Next Button */}
      {isRevealed && (
        <TouchableOpacity
          style={styles.nextButton}
          onPress={handleNext}
          activeOpacity={0.8}
        >
          <Text style={styles.nextButtonText}>
            {remaining > 0
              ? `Open Next (${remaining} left)`
              : 'View Summary'}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    centered: {
      justifyContent: 'center',
      alignItems: 'center',
      padding: theme.spacing.xl,
    },
    packTitle: {
      fontSize: theme.fontSize.xl,
      fontWeight: '700',
      color: theme.colors.text,
    },
    progress: {
      fontSize: theme.fontSize.sm,
      color: theme.colors.textSecondary,
      marginTop: theme.spacing.xs,
    },
    progressDots: {
      flexDirection: 'row',
      gap: theme.spacing.xs,
      marginTop: theme.spacing.md,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.colors.border,
    },
    dotActive: {
      backgroundColor: theme.colors.primary,
    },
    dotCurrent: {
      width: 12,
      backgroundColor: theme.colors.accent,
    },
    cardContainer: {
      marginVertical: theme.spacing.xxl,
      alignItems: 'center',
    },
    revealWrapper: {
      alignItems: 'center',
    },
    sparkleOverlay: {
      position: 'absolute',
      top: -20,
      right: -20,
      zIndex: 1,
    },
    sparkleText: {
      fontSize: 40,
      color: '#FFD700',
    },
    faceDownCard: {
      width: 240,
      height: 340,
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.xl,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 2,
      borderColor: theme.colors.accent,
    },
    faceDownText: {
      fontSize: 60,
      color: theme.colors.textInverse,
      fontWeight: '800',
    },
    tapHint: {
      fontSize: theme.fontSize.sm,
      color: theme.colors.textInverse,
      opacity: 0.6,
      marginTop: theme.spacing.sm,
    },
    ratingDisplay: {
      alignItems: 'center',
      marginBottom: theme.spacing.lg,
    },
    ratingStars: {
      fontSize: theme.fontSize.xl,
      color: '#FFD700',
    },
    cardNameDisplay: {
      fontSize: theme.fontSize.lg,
      fontWeight: '700',
      color: theme.colors.text,
      marginTop: theme.spacing.xs,
    },
    nextButton: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.lg,
      paddingHorizontal: theme.spacing.xxl,
      paddingVertical: theme.spacing.lg,
      minWidth: 200,
      alignItems: 'center',
    },
    nextButtonText: {
      fontSize: theme.fontSize.lg,
      fontWeight: '700',
      color: theme.colors.textInverse,
    },
    // Summary styles
    summaryTitle: {
      fontSize: theme.fontSize.xxl,
      fontWeight: '700',
      color: theme.colors.text,
    },
    summarySubtitle: {
      fontSize: theme.fontSize.md,
      color: theme.colors.textSecondary,
      marginTop: theme.spacing.xs,
    },
    bestCardContainer: {
      alignItems: 'center',
      marginTop: theme.spacing.xl,
      marginBottom: theme.spacing.lg,
    },
    bestCardLabel: {
      fontSize: theme.fontSize.sm,
      fontWeight: '600',
      color: theme.colors.accent,
      marginBottom: theme.spacing.sm,
      textTransform: 'uppercase',
      letterSpacing: 1,
    },
    bestCardName: {
      fontSize: theme.fontSize.md,
      fontWeight: '700',
      color: theme.colors.text,
      marginTop: theme.spacing.sm,
    },
    bestCardStars: {
      fontSize: theme.fontSize.md,
      color: '#FFD700',
    },
    summaryStats: {
      flexDirection: 'row',
      gap: theme.spacing.xl,
      marginVertical: theme.spacing.lg,
    },
    statItem: {
      alignItems: 'center',
    },
    statValue: {
      fontSize: theme.fontSize.xxl,
      fontWeight: '800',
      color: theme.colors.text,
    },
    statLabel: {
      fontSize: theme.fontSize.xs,
      color: theme.colors.textSecondary,
      marginTop: 2,
    },
    miniGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: theme.spacing.xs,
      marginVertical: theme.spacing.md,
      maxHeight: 150,
    },
    miniCard: {
      transform: [{ scale: 0.8 }],
    },
    doneButton: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.lg,
      paddingHorizontal: theme.spacing.xxl,
      paddingVertical: theme.spacing.lg,
      marginTop: theme.spacing.lg,
      minWidth: 200,
      alignItems: 'center',
    },
    doneButtonText: {
      fontSize: theme.fontSize.lg,
      fontWeight: '700',
      color: theme.colors.textInverse,
    },
  });
}
