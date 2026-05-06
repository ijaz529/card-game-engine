import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import {
  useTheme,
  useGameConfig,
  GameCard,
  getApi,
  AppTheme,
} from '@card-game/mobile';
import { Card, MetadataField } from '@card-game/core';

interface OnboardingScreenProps {
  onComplete: () => void;
}

type OnboardingStep = 'welcome' | 'selection' | 'opening' | 'done';

export function OnboardingScreen({ onComplete }: OnboardingScreenProps) {
  const theme = useTheme();
  const config = useGameConfig();
  const styles = createStyles(theme);

  const [step, setStep] = useState<OnboardingStep>('welcome');
  const [selections, setSelections] = useState<
    Record<string, string | number | boolean>
  >({});
  const [revealedCards, setRevealedCards] = useState<Card[]>([]);
  const [currentRevealIndex, setCurrentRevealIndex] = useState(-1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const flipAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;

  // Find filterable metadata fields for selection (e.g., country, team)
  const selectableFields = config.cards.metadataFields.filter(
    (f: MetadataField) => f.filterable && f.type === 'enum' && f.values,
  );

  const handleSelection = useCallback(
    (fieldKey: string, value: string) => {
      setSelections((prev) => ({ ...prev, [fieldKey]: value }));
    },
    [],
  );

  const handleSubmitOnboard = useCallback(async () => {
    setIsSubmitting(true);
    try {
      const api = getApi();
      const res = await api.post<{ cards: any[]; balance: number }>(
        '/ut/onboard',
        { countryOrMetadata: selections },
      );

      // Extract card details from the response
      const cards: Card[] = (res.data.cards ?? [])
        .map((c: any) => c.card)
        .filter(Boolean);

      setRevealedCards(cards);
      setStep('opening');
      setCurrentRevealIndex(0);
      animateCardReveal();
    } catch {
      // If already onboarded, just proceed
      onComplete();
    } finally {
      setIsSubmitting(false);
    }
  }, [selections, onComplete]);

  const animateCardReveal = useCallback(() => {
    flipAnim.setValue(0);
    scaleAnim.setValue(0.8);

    Animated.parallel([
      Animated.timing(flipAnim, {
        toValue: 1,
        duration: 600,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 5,
        tension: 80,
        useNativeDriver: true,
      }),
    ]).start();
  }, [flipAnim, scaleAnim]);

  const handleRevealNext = useCallback(() => {
    const nextIndex = currentRevealIndex + 1;
    if (nextIndex < revealedCards.length) {
      setCurrentRevealIndex(nextIndex);
      animateCardReveal();
    } else {
      setStep('done');
    }
  }, [currentRevealIndex, revealedCards, animateCardReveal]);

  const rotateY = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['90deg', '0deg'],
  });

  // ─── Welcome Step ───
  if (step === 'welcome') {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.welcomeTitle}>Welcome to</Text>
        <Text style={styles.welcomeGameName}>{config.game.name}</Text>
        <Text style={styles.welcomeSubtitle}>Ultimate Team</Text>
        <Text style={styles.welcomeDescription}>
          Build your collection, assemble the perfect squad, and compete against
          players worldwide.
        </Text>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() =>
            setStep(selectableFields.length > 0 ? 'selection' : 'opening')
          }
          activeOpacity={0.8}
        >
          <Text style={styles.primaryButtonText}>Get Started</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ─── Selection Step ───
  if (step === 'selection') {
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.selectionContent}
      >
        <Text style={styles.selectionTitle}>Choose Your Path</Text>
        <Text style={styles.selectionDescription}>
          Pick your preferences to customize your starter pack.
        </Text>

        {selectableFields.map((field: MetadataField) => (
          <View key={field.key} style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {field.icon ? `${field.icon} ` : ''}
              {field.label}
            </Text>
            <View style={styles.optionGrid}>
              {(field.values ?? []).map((value: string) => (
                <TouchableOpacity
                  key={value}
                  style={[
                    styles.optionChip,
                    selections[field.key] === value &&
                      styles.optionChipSelected,
                  ]}
                  onPress={() => handleSelection(field.key, value)}
                >
                  <Text
                    style={[
                      styles.optionText,
                      selections[field.key] === value &&
                        styles.optionTextSelected,
                    ]}
                  >
                    {value}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}

        <TouchableOpacity
          style={[styles.primaryButton, isSubmitting && styles.disabledButton]}
          onPress={handleSubmitOnboard}
          disabled={isSubmitting}
          activeOpacity={0.8}
        >
          {isSubmitting ? (
            <ActivityIndicator color={theme.colors.textInverse} />
          ) : (
            <Text style={styles.primaryButtonText}>Open Starter Pack</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    );
  }

  // ─── Pack Opening Animation ───
  if (step === 'opening') {
    const currentCard = revealedCards[currentRevealIndex];
    const remaining = revealedCards.length - currentRevealIndex - 1;

    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.openingTitle}>Starter Pack</Text>
        <Text style={styles.openingProgress}>
          Card {currentRevealIndex + 1} of {revealedCards.length}
        </Text>

        {currentCard && (
          <Animated.View
            style={[
              styles.revealCard,
              {
                transform: [{ perspective: 1000 }, { rotateY }, { scale: scaleAnim }],
              },
            ]}
          >
            <GameCard card={currentCard} size="large" showStats />
          </Animated.View>
        )}

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={handleRevealNext}
          activeOpacity={0.8}
        >
          <Text style={styles.primaryButtonText}>
            {remaining > 0 ? `Open Next (${remaining} left)` : 'Continue'}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ─── Done Step ───
  return (
    <View style={[styles.container, styles.centered]}>
      <Text style={styles.doneTitle}>You're All Set!</Text>
      <Text style={styles.doneDescription}>
        You received {revealedCards.length} cards and{' '}
        {config.economy?.starterBalance?.toLocaleString() ?? '1,000'} coins to
        get started.
      </Text>

      <View style={styles.doneSummary}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {revealedCards.map((card) => (
            <View key={card.cardId} style={styles.summaryCard}>
              <GameCard card={card} size="small" showStats={false} />
            </View>
          ))}
        </ScrollView>
      </View>

      <TouchableOpacity
        style={styles.primaryButton}
        onPress={onComplete}
        activeOpacity={0.8}
      >
        <Text style={styles.primaryButtonText}>Enter Ultimate Team</Text>
      </TouchableOpacity>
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
    welcomeTitle: {
      fontSize: theme.fontSize.lg,
      color: theme.colors.textSecondary,
      fontWeight: '500',
    },
    welcomeGameName: {
      fontSize: theme.fontSize.xxxl,
      fontWeight: '800',
      color: theme.colors.primary,
      marginTop: theme.spacing.xs,
    },
    welcomeSubtitle: {
      fontSize: theme.fontSize.xl,
      fontWeight: '700',
      color: theme.colors.text,
      marginTop: theme.spacing.xs,
    },
    welcomeDescription: {
      fontSize: theme.fontSize.md,
      color: theme.colors.textSecondary,
      textAlign: 'center',
      marginTop: theme.spacing.lg,
      lineHeight: 22,
    },
    primaryButton: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.lg,
      paddingHorizontal: theme.spacing.xxl,
      paddingVertical: theme.spacing.lg,
      marginTop: theme.spacing.xxl,
      minWidth: 200,
      alignItems: 'center',
    },
    primaryButtonText: {
      fontSize: theme.fontSize.lg,
      fontWeight: '700',
      color: theme.colors.textInverse,
    },
    disabledButton: {
      opacity: 0.6,
    },
    selectionContent: {
      padding: theme.spacing.xl,
      paddingBottom: theme.spacing.xxl * 2,
    },
    selectionTitle: {
      fontSize: theme.fontSize.xxl,
      fontWeight: '700',
      color: theme.colors.text,
      textAlign: 'center',
    },
    selectionDescription: {
      fontSize: theme.fontSize.md,
      color: theme.colors.textSecondary,
      textAlign: 'center',
      marginTop: theme.spacing.sm,
      marginBottom: theme.spacing.xl,
    },
    fieldGroup: {
      marginBottom: theme.spacing.xl,
    },
    fieldLabel: {
      fontSize: theme.fontSize.lg,
      fontWeight: '600',
      color: theme.colors.text,
      marginBottom: theme.spacing.md,
    },
    optionGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    optionChip: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.md,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    optionChipSelected: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    optionText: {
      fontSize: theme.fontSize.md,
      color: theme.colors.text,
      fontWeight: '500',
    },
    optionTextSelected: {
      color: theme.colors.textInverse,
    },
    openingTitle: {
      fontSize: theme.fontSize.xxl,
      fontWeight: '700',
      color: theme.colors.text,
    },
    openingProgress: {
      fontSize: theme.fontSize.sm,
      color: theme.colors.textSecondary,
      marginTop: theme.spacing.xs,
      marginBottom: theme.spacing.xl,
    },
    revealCard: {
      marginVertical: theme.spacing.xl,
    },
    doneTitle: {
      fontSize: theme.fontSize.xxl,
      fontWeight: '700',
      color: theme.colors.success,
    },
    doneDescription: {
      fontSize: theme.fontSize.md,
      color: theme.colors.textSecondary,
      textAlign: 'center',
      marginTop: theme.spacing.md,
      lineHeight: 22,
    },
    doneSummary: {
      marginTop: theme.spacing.xl,
      maxHeight: 160,
    },
    summaryCard: {
      marginHorizontal: theme.spacing.xs,
    },
  });
}
