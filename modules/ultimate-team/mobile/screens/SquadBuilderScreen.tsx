import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  FlatList,
} from 'react-native';
import {
  useTheme,
  useGameConfig,
  GameCard,
  getApi,
  AppTheme,
} from '@card-game/mobile';
import { Card, OwnedCard } from '@card-game/core';

interface EnrichedOwnedCard extends OwnedCard {
  card: Card;
}

interface SquadBuilderScreenProps {
  onBack: () => void;
}

export function SquadBuilderScreen({ onBack }: SquadBuilderScreenProps) {
  const theme = useTheme();
  const config = useGameConfig();
  const styles = createStyles(theme);

  const squadConfig = config.squad;
  const squadSize = squadConfig?.size ?? 11;

  const [squadCardIds, setSquadCardIds] = useState<string[]>([]);
  const [squadCards, setSquadCards] = useState<EnrichedOwnedCard[]>([]);
  const [clubCards, setClubCards] = useState<EnrichedOwnedCard[]>([]);
  const [squadRating, setSquadRating] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const api = getApi();
      const [squadRes, clubRes] = await Promise.all([
        api.get('/ut/squad'),
        api.get('/ut/club', { params: { limit: 100 } }),
      ]);

      const squad = squadRes.data;
      setSquadCardIds(squad.cardIds ?? []);
      setSquadCards(squad.cards ?? []);
      setSquadRating(squad.squadRating ?? 0);
      setClubCards(clubRes.data.data ?? []);
    } catch {
      Alert.alert('Error', 'Failed to load squad data');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const squadIdSet = new Set(squadCardIds);

  const availableClubCards = clubCards.filter(
    (c) => !squadIdSet.has(c.id) && (!c.locked || c.lockReason === 'squad'),
  );

  const handleAddToSquad = useCallback(
    (ownedCard: EnrichedOwnedCard) => {
      if (squadCardIds.length >= squadSize) {
        Alert.alert('Squad Full', `Your squad can only hold ${squadSize} cards.`);
        return;
      }
      setSquadCardIds((prev) => [...prev, ownedCard.id]);
      setSquadCards((prev) => [...prev, ownedCard]);
    },
    [squadCardIds, squadSize],
  );

  const handleRemoveFromSquad = useCallback((ownedCardId: string) => {
    setSquadCardIds((prev) => prev.filter((id) => id !== ownedCardId));
    setSquadCards((prev) => prev.filter((c) => c.id !== ownedCardId));
  }, []);

  const handleAutofill = useCallback(async () => {
    try {
      setIsLoading(true);
      const api = getApi();
      const res = await api.get('/ut/squad/autofill');
      setSquadRating(res.data.squadRating ?? 0);
      // Reload full data
      await loadData();
    } catch {
      Alert.alert('Error', 'Failed to autofill squad');
    } finally {
      setIsLoading(false);
    }
  }, [loadData]);

  const handleSave = useCallback(async () => {
    setIsSaving(true);
    try {
      const api = getApi();
      const res = await api.put('/ut/squad', { cardIds: squadCardIds });
      setSquadRating(res.data.squadRating ?? 0);
      Alert.alert('Saved', 'Squad updated successfully');
    } catch (error: any) {
      const message =
        error?.response?.data?.message ?? 'Failed to save squad';
      Alert.alert('Error', message);
    } finally {
      setIsSaving(false);
    }
  }, [squadCardIds]);

  // Composition requirements display
  const compositionErrors: string[] = [];
  if (squadConfig?.composition) {
    for (const [categoryKey, minCount] of Object.entries(
      squadConfig.composition,
    )) {
      const current = squadCards.filter(
        (c) => c.card?.category === categoryKey,
      ).length;
      if (current < minCount) {
        compositionErrors.push(
          `${categoryKey}: ${current}/${minCount}`,
        );
      }
    }
  }

  if (isLoading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Squad Builder</Text>
        <View style={styles.ratingBadge}>
          <Text style={styles.ratingText}>{squadRating.toFixed(1)}</Text>
        </View>
      </View>

      {/* Composition Requirements */}
      {compositionErrors.length > 0 && (
        <View style={styles.compositionBar}>
          <Text style={styles.compositionLabel}>Requirements: </Text>
          {compositionErrors.map((err) => (
            <View key={err} style={styles.compositionChip}>
              <Text style={styles.compositionChipText}>{err}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Squad Grid */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Squad ({squadCards.length}/{squadSize})
          </Text>
          <View style={styles.sectionActions}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleAutofill}
            >
              <Text style={styles.actionButtonText}>Autofill</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, styles.saveButton]}
              onPress={handleSave}
              disabled={isSaving}
            >
              <Text style={styles.saveButtonText}>
                {isSaving ? 'Saving...' : 'Save'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.cardGrid}>
            {squadCards.map((ownedCard) =>
              ownedCard.card ? (
                <TouchableOpacity
                  key={ownedCard.id}
                  onPress={() => handleRemoveFromSquad(ownedCard.id)}
                  activeOpacity={0.7}
                >
                  <GameCard
                    card={ownedCard.card}
                    size="small"
                    showStats={false}
                  />
                  <Text style={styles.removeHint}>Tap to remove</Text>
                </TouchableOpacity>
              ) : null,
            )}
            {/* Empty slots */}
            {Array.from({ length: squadSize - squadCards.length }).map(
              (_, i) => (
                <View key={`empty-${i}`} style={styles.emptySlot}>
                  <Text style={styles.emptySlotText}>+</Text>
                </View>
              ),
            )}
          </View>
        </ScrollView>
      </View>

      {/* Club Cards */}
      <View style={styles.clubSection}>
        <Text style={styles.sectionTitle}>
          Available Cards ({availableClubCards.length})
        </Text>
        <FlatList
          data={availableClubCards}
          keyExtractor={(item) => item.id}
          numColumns={3}
          columnWrapperStyle={styles.clubRow}
          renderItem={({ item }) =>
            item.card ? (
              <TouchableOpacity
                onPress={() => handleAddToSquad(item)}
                activeOpacity={0.7}
              >
                <GameCard
                  card={item.card}
                  size="small"
                  showStats={false}
                />
              </TouchableOpacity>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.emptyClub}>
              <Text style={styles.emptyText}>
                No available cards. Open some packs!
              </Text>
            </View>
          }
        />
      </View>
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
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: theme.spacing.lg,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
    },
    backText: {
      fontSize: theme.fontSize.md,
      color: theme.colors.accent,
      fontWeight: '600',
    },
    title: {
      fontSize: theme.fontSize.xl,
      fontWeight: '700',
      color: theme.colors.text,
    },
    ratingBadge: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.sm,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    ratingText: {
      fontSize: theme.fontSize.md,
      fontWeight: '700',
      color: theme.colors.textInverse,
    },
    compositionBar: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      padding: theme.spacing.md,
      backgroundColor: theme.colors.warning + '20',
      gap: theme.spacing.xs,
    },
    compositionLabel: {
      fontSize: theme.fontSize.xs,
      color: theme.colors.warning,
      fontWeight: '600',
    },
    compositionChip: {
      backgroundColor: theme.colors.warning + '30',
      borderRadius: theme.borderRadius.sm,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2,
    },
    compositionChipText: {
      fontSize: theme.fontSize.xs,
      color: theme.colors.warning,
      fontWeight: '500',
    },
    section: {
      padding: theme.spacing.lg,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
    },
    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: theme.spacing.md,
    },
    sectionTitle: {
      fontSize: theme.fontSize.lg,
      fontWeight: '700',
      color: theme.colors.text,
    },
    sectionActions: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    actionButton: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.sm,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    actionButtonText: {
      fontSize: theme.fontSize.sm,
      color: theme.colors.text,
      fontWeight: '600',
    },
    saveButton: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    saveButtonText: {
      fontSize: theme.fontSize.sm,
      color: theme.colors.textInverse,
      fontWeight: '700',
    },
    cardGrid: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    removeHint: {
      fontSize: 9,
      color: theme.colors.error,
      textAlign: 'center',
      marginTop: 2,
    },
    emptySlot: {
      width: 100,
      height: 120,
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderStyle: 'dashed',
      justifyContent: 'center',
      alignItems: 'center',
    },
    emptySlotText: {
      fontSize: theme.fontSize.xxl,
      color: theme.colors.textSecondary,
    },
    clubSection: {
      flex: 1,
      padding: theme.spacing.lg,
    },
    clubRow: {
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.sm,
    },
    emptyClub: {
      paddingVertical: theme.spacing.xxl,
      alignItems: 'center',
    },
    emptyText: {
      fontSize: theme.fontSize.md,
      color: theme.colors.textSecondary,
    },
  });
}
