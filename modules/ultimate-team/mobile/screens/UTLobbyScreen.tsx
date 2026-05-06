import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import {
  useTheme,
  useGameConfig,
  CoinBalance,
  GameCard,
  getApi,
  AppTheme,
} from '@card-game/mobile';
import { Card, FormatDefinition } from '@card-game/core';
import { SquadResponse } from '../../types';

interface UTLobbyScreenProps {
  onNavigateToSquadBuilder: () => void;
  onNavigateToMarket: () => void;
  onNavigateToPacks: () => void;
  onNavigateToQuickMatch: (formatKey: string) => void;
  onNavigateToSquadBattles: () => void;
  onNavigateToWager?: () => void;
}

export function UTLobbyScreen({
  onNavigateToSquadBuilder,
  onNavigateToMarket,
  onNavigateToPacks,
  onNavigateToQuickMatch,
  onNavigateToSquadBattles,
  onNavigateToWager,
}: UTLobbyScreenProps) {
  const theme = useTheme();
  const config = useGameConfig();
  const styles = createStyles(theme);

  const [balance, setBalance] = useState(0);
  const [squad, setSquad] = useState<SquadResponse | null>(null);
  const [selectedFormat, setSelectedFormat] = useState(
    config.match.formats[0]?.key ?? '',
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const api = getApi();
      const [balanceRes, squadRes] = await Promise.all([
        api.get<{ balance: number }>('/ut/balance'),
        api.get<SquadResponse>('/ut/squad'),
      ]);
      setBalance(balanceRes.data.balance);
      setSquad(squadRes.data);
    } catch {
      // Silent failure — will show empty state
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadData();
  }, [loadData]);

  const topCards: Card[] = (squad?.cards ?? [])
    .map((c) => c.card)
    .filter((c): c is Card => c !== null)
    .sort((a, b) => b.starRating - a.starRating)
    .slice(0, 3);

  if (isLoading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
      }
    >
      {/* Header with balance */}
      <View style={styles.header}>
        <Text style={styles.title}>Ultimate Team</Text>
        <CoinBalance balance={balance} onPress={onNavigateToPacks} />
      </View>

      {/* Active Deck Preview */}
      <TouchableOpacity
        style={styles.deckPreview}
        onPress={onNavigateToSquadBuilder}
        activeOpacity={0.8}
      >
        <View style={styles.deckHeader}>
          <Text style={styles.sectionTitle}>Your Squad</Text>
          <View style={styles.ratingBadge}>
            <Text style={styles.ratingText}>
              {squad?.squadRating?.toFixed(1) ?? '0.0'}
            </Text>
          </View>
        </View>
        <View style={styles.cardRow}>
          {topCards.length > 0 ? (
            topCards.map((card) => (
              <GameCard
                key={card.cardId}
                card={card}
                size="small"
                showStats={false}
              />
            ))
          ) : (
            <View style={styles.emptySquad}>
              <Text style={styles.emptyText}>
                Build your squad to get started
              </Text>
            </View>
          )}
        </View>
        <Text style={styles.editSquadText}>Tap to edit squad</Text>
      </TouchableOpacity>

      {/* Format Selector */}
      <View style={styles.formatSelector}>
        <Text style={styles.sectionTitle}>Match Format</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {config.match.formats.map((format: FormatDefinition) => (
            <TouchableOpacity
              key={format.key}
              style={[
                styles.formatChip,
                selectedFormat === format.key && styles.formatChipActive,
              ]}
              onPress={() => setSelectedFormat(format.key)}
            >
              <Text
                style={[
                  styles.formatChipText,
                  selectedFormat === format.key && styles.formatChipTextActive,
                ]}
              >
                {format.icon ? `${format.icon} ` : ''}
                {format.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Match Mode Buttons */}
      <View style={styles.matchModes}>
        <TouchableOpacity
          style={[styles.modeButton, styles.primaryMode]}
          onPress={() => onNavigateToQuickMatch(selectedFormat)}
          activeOpacity={0.8}
        >
          <Text style={styles.modeIcon}>{'>'}</Text>
          <Text style={styles.modeTitle}>Quick Match</Text>
          <Text style={styles.modeDescription}>
            Find an online opponent
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.modeButton, styles.secondaryMode]}
          onPress={onNavigateToSquadBattles}
          activeOpacity={0.8}
        >
          <Text style={styles.modeIcon}>{'#'}</Text>
          <Text style={styles.modeTitle}>Squad Battles</Text>
          <Text style={styles.modeDescription}>
            Play against the CPU
          </Text>
        </TouchableOpacity>

        {config.features.wagers && onNavigateToWager && (
          <TouchableOpacity
            style={[styles.modeButton, styles.wagerMode]}
            onPress={onNavigateToWager}
            activeOpacity={0.8}
          >
            <Text style={styles.modeIcon}>{'$'}</Text>
            <Text style={styles.modeTitle}>Wager Match</Text>
            <Text style={styles.modeDescription}>
              Risk coins for big rewards
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Quick Links */}
      <View style={styles.quickLinks}>
        <TouchableOpacity
          style={styles.quickLink}
          onPress={onNavigateToMarket}
        >
          <Text style={styles.quickLinkText}>Transfer Market</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.quickLink}
          onPress={onNavigateToPacks}
        >
          <Text style={styles.quickLinkText}>Pack Store</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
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
    content: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing.xxl,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: theme.spacing.xl,
    },
    title: {
      fontSize: theme.fontSize.xxl,
      fontWeight: '700',
      color: theme.colors.text,
    },
    deckPreview: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.lg,
      padding: theme.spacing.lg,
      marginBottom: theme.spacing.xl,
    },
    deckHeader: {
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
    ratingBadge: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.sm,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    ratingText: {
      fontSize: theme.fontSize.sm,
      fontWeight: '700',
      color: theme.colors.textInverse,
    },
    cardRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: theme.spacing.sm,
    },
    emptySquad: {
      paddingVertical: theme.spacing.xxl,
      alignItems: 'center',
    },
    emptyText: {
      fontSize: theme.fontSize.md,
      color: theme.colors.textSecondary,
    },
    editSquadText: {
      fontSize: theme.fontSize.xs,
      color: theme.colors.accent,
      textAlign: 'center',
      marginTop: theme.spacing.sm,
    },
    formatSelector: {
      marginBottom: theme.spacing.xl,
    },
    formatChip: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.round,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      marginRight: theme.spacing.sm,
      marginTop: theme.spacing.sm,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    formatChipActive: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    formatChipText: {
      fontSize: theme.fontSize.sm,
      color: theme.colors.textSecondary,
      fontWeight: '600',
    },
    formatChipTextActive: {
      color: theme.colors.textInverse,
    },
    matchModes: {
      gap: theme.spacing.md,
      marginBottom: theme.spacing.xl,
    },
    modeButton: {
      borderRadius: theme.borderRadius.lg,
      padding: theme.spacing.lg,
    },
    primaryMode: {
      backgroundColor: theme.colors.primary,
    },
    secondaryMode: {
      backgroundColor: theme.colors.secondary,
    },
    wagerMode: {
      backgroundColor: theme.colors.accent,
    },
    modeIcon: {
      fontSize: theme.fontSize.xxl,
      color: theme.colors.textInverse,
      marginBottom: theme.spacing.xs,
    },
    modeTitle: {
      fontSize: theme.fontSize.lg,
      fontWeight: '700',
      color: theme.colors.textInverse,
    },
    modeDescription: {
      fontSize: theme.fontSize.sm,
      color: theme.colors.textInverse,
      opacity: 0.8,
      marginTop: theme.spacing.xs,
    },
    quickLinks: {
      flexDirection: 'row',
      gap: theme.spacing.md,
    },
    quickLink: {
      flex: 1,
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.lg,
      padding: theme.spacing.lg,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    quickLinkText: {
      fontSize: theme.fontSize.md,
      fontWeight: '600',
      color: theme.colors.text,
    },
  });
}
