import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import Slider from '@react-native-community/slider';
import type { CategoryDefinition } from '@card-game/core';
import { defaultEvenSplit, type DeckSplit } from '@card-game/core';
import { useTheme, useGameConfig } from '@card-game/mobile';

/**
 * Lobby card shape — the minimum fields the lobby needs to render and
 * curate. Games adapt their own card type to this when calling the lobby.
 */
export interface LobbyCard {
  cardId: string;
  name: string;
  imageUrl?: string;
  thumbnailUrl?: string;
  category?: string;
  starRating?: number;
  /** Free-form metadata (team, country, era, etc.) used for grouping. */
  [key: string]: unknown;
}

interface Props {
  cards: LobbyCard[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  /** Fired when the user confirms the curated deck. */
  onStart: (deckSize: number, disabledCardIds: string[]) => void;
  onBack: () => void;
  /**
   * Function returning per-category counts for a chosen deck total. Defaults
   * to evenly distributing across `config.cards.categories`. Games that need
   * a weighted split (cricket: 4/4/3, etc.) pass their own.
   */
  splitForDeck?: (total: number, categories: CategoryDefinition[]) => DeckSplit;
  /**
   * Function returning the group key for a card (used by the team/era/group
   * filter pill bar). Defaults to `card.team ?? card.country ?? card.era`.
   */
  groupBy?: (card: LobbyCard) => string;
  /** Empty-state CTA shown when `cards` is empty. */
  emptyState?: {
    title: string;
    body: string;
    ctaLabel: string;
    onCta: () => void;
  };
}

export function ArcadeLobbyScreen({
  cards, loading, error, onRetry, onStart, onBack,
  splitForDeck = defaultEvenSplit,
  groupBy: groupByOverride,
  emptyState,
}: Props) {
  const theme = useTheme();
  const config = useGameConfig();
  const styles = createStyles(theme);

  const deckCfg = config.match.deckSize;
  const isConfigurableDeck = typeof deckCfg === 'object';
  const minDeck = isConfigurableDeck ? (deckCfg as { min: number }).min : (deckCfg as number);
  const maxDeck = isConfigurableDeck ? (deckCfg as { max: number }).max : (deckCfg as number);
  const stepDeck = isConfigurableDeck ? (deckCfg as { step: number }).step : 1;
  const defaultDeck = isConfigurableDeck ? (deckCfg as { default: number }).default : (deckCfg as number);

  const categories = config.cards.categories ?? [];
  const groupBy = groupByOverride ?? defaultGroupBy;

  const [deckSize, setDeckSize] = useState<number>(defaultDeck);
  const [disabledCardIds, setDisabledCardIds] = useState<Set<string>>(new Set());
  const [selectedGroup, setSelectedGroup] = useState<string>('All');

  const enabled = useMemo(
    () => cards.filter((c) => !disabledCardIds.has(c.cardId)),
    [cards, disabledCardIds],
  );

  const enabledByCategory = useMemo(() => {
    const out: Record<string, number> = {};
    for (const cat of categories) out[cat.key] = 0;
    for (const card of enabled) {
      if (card.category && out[card.category] != null) out[card.category]++;
    }
    return out;
  }, [enabled, categories]);

  const groups = useMemo(() => {
    const set = new Set<string>();
    cards.forEach((c) => set.add(groupBy(c)));
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [cards, groupBy]);

  const visible = useMemo(
    () => (selectedGroup === 'All' ? cards : cards.filter((c) => groupBy(c) === selectedGroup)),
    [cards, selectedGroup, groupBy],
  );

  const split = useMemo(
    () => splitForDeck(deckSize, categories),
    [deckSize, categories, splitForDeck],
  );

  const validation = useMemo(() => {
    if (categories.length === 0) {
      // Categoryless game — just need 2× deckSize total enabled cards.
      const need = deckSize * 2;
      if (enabled.length < need) {
        return { ok: false, msg: `Need ${need} cards, have ${enabled.length}` };
      }
      return { ok: true, msg: '' };
    }
    for (const cat of categories) {
      const need = (split[cat.key] ?? 0) * 2;
      const have = enabledByCategory[cat.key] ?? 0;
      if (have < need) return { ok: false, msg: `Need ${need} ${cat.label}, have ${have}` };
    }
    return { ok: true, msg: '' };
  }, [enabled.length, deckSize, categories, split, enabledByCategory]);

  const handleToggleCard = useCallback((cardId: string) => {
    setDisabledCardIds((prev) => {
      const next = new Set(prev);
      if (next.has(cardId)) next.delete(cardId);
      else next.add(cardId);
      return next;
    });
  }, []);

  const handleToggleGroup = useCallback(() => {
    if (selectedGroup === 'All') return;
    const groupCards = cards.filter((c) => groupBy(c) === selectedGroup);
    const allDisabled = groupCards.every((c) => disabledCardIds.has(c.cardId));
    setDisabledCardIds((prev) => {
      const next = new Set(prev);
      if (allDisabled) groupCards.forEach((c) => next.delete(c.cardId));
      else groupCards.forEach((c) => next.add(c.cardId));
      return next;
    });
  }, [cards, selectedGroup, groupBy, disabledCardIds]);

  const handleStart = useCallback(() => {
    if (!validation.ok) {
      Alert.alert('Not enough cards', validation.msg);
      return;
    }
    onStart(deckSize, Array.from(disabledCardIds));
  }, [validation, deckSize, disabledCardIds, onStart]);

  // ── Render branches ──
  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }
  if (error) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.errorText}>{error}</Text>
        {onRetry && (
          <TouchableOpacity onPress={onRetry} style={styles.retryBtn}>
            <Text style={styles.retryText}>RETRY</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }
  if (cards.length === 0 && emptyState) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.emptyTitle}>{emptyState.title}</Text>
        <Text style={styles.emptyBody}>{emptyState.body}</Text>
        <TouchableOpacity onPress={emptyState.onCta} style={styles.emptyCtaBtn}>
          <Text style={styles.emptyCtaText}>{emptyState.ctaLabel}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>ARCADE LOBBY</Text>
        <View style={{ width: 60 }} />
      </View>

      {isConfigurableDeck && (
        <View style={styles.controls}>
          <View style={styles.deckSizeHeader}>
            <Text style={styles.deckSizeLabel}>DECK SIZE</Text>
            <Text style={styles.deckSizeValue}>{deckSize}</Text>
          </View>
          <Slider
            style={styles.slider}
            minimumValue={minDeck}
            maximumValue={maxDeck}
            step={stepDeck}
            value={deckSize}
            onValueChange={setDeckSize}
            minimumTrackTintColor={theme.colors.primary}
            maximumTrackTintColor={theme.colors.border}
            thumbTintColor={theme.colors.primary}
          />
          {categories.length > 0 && (
            <Text style={styles.deckSizeSplit}>
              {categories.map((c) => `${split[c.key] ?? 0} ${c.label}`).join(' · ')} per player
            </Text>
          )}
        </View>
      )}

      <View style={[styles.statusBanner, !validation.ok && styles.statusBannerError]}>
        <Text style={styles.statusBannerText} numberOfLines={1}>
          {enabled.length} / {cards.length} enabled
          {categories.length > 0
            ? ' · ' + categories.map((c) => `${c.label.slice(0, 3).toUpperCase()} ${enabledByCategory[c.key] ?? 0}`).join(' · ')
            : ''}
        </Text>
        {!validation.ok && <Text style={styles.statusBannerSub}>{validation.msg}</Text>}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.groupPills}
        style={styles.groupPillsScroll}>
        {groups.map((g) => {
          const active = g === selectedGroup;
          return (
            <TouchableOpacity
              key={g}
              onPress={() => setSelectedGroup(g)}
              style={[styles.groupPill, active && styles.groupPillActive]}>
              <Text style={[styles.groupPillText, active && styles.groupPillTextActive]} numberOfLines={1}>
                {g}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {selectedGroup !== 'All' && (
        <TouchableOpacity onPress={handleToggleGroup} style={styles.toggleGroupBtn}>
          <Text style={styles.toggleGroupText}>TOGGLE WHOLE GROUP</Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={visible}
        keyExtractor={(c) => c.cardId}
        numColumns={3}
        key={selectedGroup}
        contentContainerStyle={styles.list}
        columnWrapperStyle={styles.row}
        renderItem={({ item }) => {
          const isDisabled = disabledCardIds.has(item.cardId);
          const stars = item.starRating ?? 0;
          return (
            <TouchableOpacity
              style={[styles.cell, isDisabled && styles.cellDisabled]}
              activeOpacity={0.7}
              onPress={() => handleToggleCard(item.cardId)}>
              <View style={styles.cellInner}>
                {item.imageUrl || item.thumbnailUrl ? (
                  <Image
                    source={{ uri: item.thumbnailUrl ?? item.imageUrl, cache: 'default' }}
                    style={[styles.cellImage, isDisabled && styles.cellImageDisabled]}
                  />
                ) : (
                  <View style={[styles.cellImage, styles.cellImagePlaceholder]}>
                    <Text style={styles.cellImagePlaceholderText}>{item.name.charAt(0)}</Text>
                  </View>
                )}
                {isDisabled && (
                  <View style={styles.disabledOverlay}>
                    <Text style={styles.disabledOverlayText}>OFF</Text>
                  </View>
                )}
                <View style={styles.cellOverlay}>
                  <Text style={styles.cellName} numberOfLines={1}>{item.name}</Text>
                  {stars > 0 && <Text style={styles.cellStars}>{stars.toFixed(1)}★</Text>}
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.startBtn, !validation.ok && styles.startBtnDisabled]}
          onPress={handleStart}
          disabled={!validation.ok}
          activeOpacity={0.85}>
          <Text style={styles.startBtnText}>START MATCH</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function defaultGroupBy(card: LobbyCard): string {
  return (
    (card.team as string | undefined) ??
    (card.country as string | undefined) ??
    (card.era as string | undefined) ??
    'Other'
  );
}

function createStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.background },
    center: { justifyContent: 'center', alignItems: 'center', padding: theme.spacing.lg },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.xxl,
      paddingBottom: theme.spacing.sm,
    },
    backBtn: { paddingVertical: 4, width: 60 },
    backText: { color: theme.colors.primary, fontSize: theme.fontSize.md, fontWeight: '700' },
    title: {
      color: theme.colors.text,
      fontSize: theme.fontSize.lg,
      fontWeight: '900',
      letterSpacing: 2,
    },

    errorText: { color: theme.colors.error, fontSize: theme.fontSize.md, marginBottom: theme.spacing.lg, textAlign: 'center' },
    retryBtn: {
      height: 40,
      paddingHorizontal: theme.spacing.xl,
      borderRadius: theme.borderRadius.round,
      borderWidth: 1,
      borderColor: theme.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    retryText: {
      color: theme.colors.primary,
      fontSize: theme.fontSize.sm,
      lineHeight: 16,
      fontWeight: '900',
      letterSpacing: 2,
      includeFontPadding: false,
    },
    emptyTitle: {
      color: theme.colors.text,
      fontSize: theme.fontSize.xl,
      fontWeight: '900',
      letterSpacing: 1,
      marginBottom: theme.spacing.md,
      textAlign: 'center',
    },
    emptyBody: {
      color: theme.colors.textSecondary,
      fontSize: theme.fontSize.md,
      textAlign: 'center',
      marginBottom: theme.spacing.xl,
      lineHeight: 22,
      paddingHorizontal: theme.spacing.lg,
    },
    emptyCtaBtn: {
      height: 52,
      paddingHorizontal: theme.spacing.xxl,
      borderRadius: theme.borderRadius.lg,
      backgroundColor: theme.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyCtaText: {
      color: theme.colors.textInverse,
      fontSize: theme.fontSize.md,
      lineHeight: 20,
      fontWeight: '900',
      letterSpacing: 2,
      includeFontPadding: false,
    },

    controls: { paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.sm },
    deckSizeHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
    deckSizeLabel: {
      color: theme.colors.textSecondary,
      fontSize: theme.fontSize.sm,
      fontWeight: '700',
      letterSpacing: 2,
    },
    deckSizeValue: {
      color: theme.colors.primary,
      fontSize: theme.fontSize.xl,
      fontWeight: '900',
    },
    slider: { width: '100%', height: 36, marginTop: 4 },
    deckSizeSplit: {
      color: theme.colors.textSecondary,
      fontSize: theme.fontSize.xs,
      fontWeight: '600',
      textAlign: 'center',
      marginTop: -4,
    },

    statusBanner: {
      marginHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    statusBannerError: {
      borderColor: theme.colors.error,
      backgroundColor: theme.colors.error + '15',
    },
    statusBannerText: {
      color: theme.colors.text,
      fontSize: theme.fontSize.xs,
      fontWeight: '800',
      textAlign: 'center',
    },
    statusBannerSub: {
      color: theme.colors.error,
      fontSize: theme.fontSize.xs,
      fontWeight: '700',
      textAlign: 'center',
      marginTop: 2,
    },

    groupPillsScroll: { maxHeight: 44, marginTop: theme.spacing.sm },
    groupPills: { paddingHorizontal: theme.spacing.lg, gap: theme.spacing.sm, alignItems: 'center' },
    groupPill: {
      height: 32,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.borderRadius.round,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    groupPillActive: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primary + '22',
    },
    groupPillText: {
      color: theme.colors.textSecondary,
      fontSize: theme.fontSize.sm,
      lineHeight: 16,
      fontWeight: '700',
      letterSpacing: 1,
      includeFontPadding: false,
    },
    groupPillTextActive: { color: theme.colors.primary },

    toggleGroupBtn: { alignSelf: 'center', paddingVertical: 4, marginTop: theme.spacing.xs },
    toggleGroupText: {
      color: theme.colors.accent,
      fontSize: theme.fontSize.xs,
      fontWeight: '900',
      letterSpacing: 1.5,
    },

    list: { paddingHorizontal: theme.spacing.md, paddingTop: theme.spacing.sm, paddingBottom: 100 },
    row: { gap: theme.spacing.sm, marginBottom: theme.spacing.sm },
    cell: { flex: 1 / 3, aspectRatio: 0.78 },
    cellDisabled: { opacity: 0.5 },
    cellInner: {
      flex: 1,
      borderRadius: theme.borderRadius.md,
      overflow: 'hidden',
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    cellImage: { width: '100%', height: '100%' },
    cellImageDisabled: { opacity: 0.4 },
    cellImagePlaceholder: {
      backgroundColor: theme.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cellImagePlaceholderText: { color: theme.colors.text, fontSize: 28, fontWeight: '900' },
    disabledOverlay: {
      position: 'absolute',
      top: 0, left: 0, right: 0, bottom: 0,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: 'rgba(0,0,0,0.55)',
    },
    disabledOverlayText: {
      color: theme.colors.error,
      fontSize: theme.fontSize.md,
      fontWeight: '900',
      letterSpacing: 2,
    },
    cellOverlay: {
      position: 'absolute',
      bottom: 0, left: 0, right: 0,
      paddingHorizontal: 6,
      paddingVertical: 4,
      backgroundColor: 'rgba(0,0,0,0.65)',
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    cellName: { flex: 1, color: theme.colors.text, fontSize: 11, fontWeight: '800' },
    cellStars: { color: theme.colors.accent, fontSize: 10, fontWeight: '900', marginLeft: 4 },

    footer: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      backgroundColor: theme.colors.background,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
    },
    startBtn: {
      height: 56,
      borderRadius: theme.borderRadius.lg,
      backgroundColor: theme.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    startBtnDisabled: { opacity: 0.5, backgroundColor: theme.colors.surface },
    startBtnText: {
      color: theme.colors.textInverse,
      fontSize: theme.fontSize.lg,
      lineHeight: 22,
      fontWeight: '900',
      letterSpacing: 3,
      textAlign: 'center',
      includeFontPadding: false,
    },
  });
}
