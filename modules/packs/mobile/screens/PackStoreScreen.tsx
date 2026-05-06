import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {
  useTheme,
  useGameConfig,
  CoinBalance,
  getApi,
  AppTheme,
} from '@card-game/mobile';
import { PackDefinition, Card } from '@card-game/core';

interface PackStoreScreenProps {
  onOpenPack: (cards: Card[]) => void;
  onBack?: () => void;
}

export function PackStoreScreen({ onOpenPack, onBack }: PackStoreScreenProps) {
  const theme = useTheme();
  const config = useGameConfig();
  const styles = createStyles(theme);

  const [packs, setPacks] = useState<PackDefinition[]>([]);
  const [balance, setBalance] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [openingPack, setOpeningPack] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const api = getApi();
      const [packsRes, balanceRes] = await Promise.all([
        api.get<{ data: PackDefinition[] }>('/ut/packs'),
        api.get<{ balance: number }>('/ut/balance'),
      ]);
      setPacks(packsRes.data.data ?? []);
      setBalance(balanceRes.data.balance);
    } catch {
      // Silent failure
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOpenPack = useCallback(
    async (packDef: PackDefinition) => {
      if (packDef.cost > balance) {
        Alert.alert(
          'Insufficient Coins',
          `You need ${packDef.cost.toLocaleString()} coins but only have ${balance.toLocaleString()}.`,
        );
        return;
      }

      Alert.alert(
        `Open ${packDef.name}`,
        `This will cost ${packDef.cost.toLocaleString()} coins. ${packDef.cardCount} cards with ${formatGuarantees(packDef)}.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Open',
            onPress: async () => {
              setOpeningPack(packDef.key);
              try {
                const api = getApi();
                const res = await api.post<{ cards: Card[] }>(
                  `/ut/packs/${packDef.key}/open`,
                );
                setBalance((prev) => prev - packDef.cost);
                onOpenPack(res.data.cards);
              } catch (error: any) {
                Alert.alert(
                  'Error',
                  error?.response?.data?.message ?? 'Failed to open pack',
                );
              } finally {
                setOpeningPack(null);
              }
            },
          },
        ],
      );
    },
    [balance, onOpenPack],
  );

  const handleClaimDaily = useCallback(async () => {
    setOpeningPack('daily');
    try {
      const api = getApi();
      const res = await api.post<{ cards: Card[] }>('/ut/packs/daily');
      onOpenPack(res.data.cards);
    } catch (error: any) {
      Alert.alert(
        'Daily Pack',
        error?.response?.data?.message ?? 'Failed to claim daily pack',
      );
    } finally {
      setOpeningPack(null);
    }
  }, [onOpenPack]);

  if (isLoading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack}>
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>
        )}
        <Text style={styles.title}>Pack Store</Text>
        <CoinBalance balance={balance} />
      </View>

      {/* Daily Pack */}
      <TouchableOpacity
        style={styles.dailyPack}
        onPress={handleClaimDaily}
        disabled={openingPack === 'daily'}
        activeOpacity={0.8}
      >
        {openingPack === 'daily' ? (
          <ActivityIndicator color={theme.colors.textInverse} />
        ) : (
          <>
            <Text style={styles.dailyIcon}>{'*'}</Text>
            <View style={styles.dailyInfo}>
              <Text style={styles.dailyTitle}>Daily Pack</Text>
              <Text style={styles.dailyDescription}>
                Claim your free daily pack
              </Text>
            </View>
            <View style={styles.freeBadge}>
              <Text style={styles.freeText}>FREE</Text>
            </View>
          </>
        )}
      </TouchableOpacity>

      {/* Pack Grid */}
      <View style={styles.packGrid}>
        {packs.map((pack) => {
          const isOpening = openingPack === pack.key;
          const canAfford = balance >= pack.cost;

          return (
            <TouchableOpacity
              key={pack.key}
              style={[
                styles.packCard,
                !canAfford && styles.packCardDisabled,
              ]}
              onPress={() => handleOpenPack(pack)}
              disabled={isOpening || !canAfford}
              activeOpacity={0.8}
            >
              {isOpening ? (
                <ActivityIndicator
                  color={theme.colors.primary}
                  style={styles.packLoading}
                />
              ) : (
                <>
                  {/* Pack Icon */}
                  <View
                    style={[
                      styles.packIcon,
                      { backgroundColor: getPackColor(pack.tier, theme) },
                    ]}
                  >
                    <Text style={styles.packIconText}>{pack.icon}</Text>
                  </View>

                  {/* Pack Info */}
                  <Text style={styles.packName}>{pack.name}</Text>
                  <Text style={styles.packCardCount}>
                    {pack.cardCount} cards
                  </Text>

                  {/* Guarantees */}
                  <View style={styles.guaranteeBadge}>
                    <Text style={styles.guaranteeText}>
                      {formatGuaranteesShort(pack)}
                    </Text>
                  </View>

                  {/* Cost */}
                  <View style={styles.costContainer}>
                    <Text style={styles.costIcon}>
                      {config.economy?.currency.icon ?? ''}
                    </Text>
                    <Text
                      style={[
                        styles.costValue,
                        !canAfford && styles.costInsufficient,
                      ]}
                    >
                      {pack.cost.toLocaleString()}
                    </Text>
                  </View>
                </>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

function formatGuarantees(pack: PackDefinition): string {
  return pack.guarantees
    .map(
      (g) =>
        `${g.count}x ${g.minStars}${'*'.repeat(1)}+ star`,
    )
    .join(', ');
}

function formatGuaranteesShort(pack: PackDefinition): string {
  const best = pack.guarantees.reduce(
    (max, g) => (g.minStars > max.minStars ? g : max),
    pack.guarantees[0],
  );
  if (!best) return '';
  return `${best.count}x ${'*'.repeat(best.minStars)}+`;
}

function getPackColor(tier: number, theme: AppTheme): string {
  const colors = [
    '#CD7F32', // Bronze
    '#C0C0C0', // Silver
    '#FFD700', // Gold
    theme.colors.primary, // Premium
    theme.colors.accent, // Special
  ];
  return colors[Math.min(tier, colors.length - 1)] ?? theme.colors.surface;
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    centered: {
      flex: 1,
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
    backText: {
      fontSize: theme.fontSize.md,
      color: theme.colors.accent,
      fontWeight: '600',
    },
    title: {
      fontSize: theme.fontSize.xxl,
      fontWeight: '700',
      color: theme.colors.text,
    },
    dailyPack: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.success,
      borderRadius: theme.borderRadius.lg,
      padding: theme.spacing.lg,
      marginBottom: theme.spacing.xl,
    },
    dailyIcon: {
      fontSize: theme.fontSize.xxl,
      marginRight: theme.spacing.md,
    },
    dailyInfo: {
      flex: 1,
    },
    dailyTitle: {
      fontSize: theme.fontSize.lg,
      fontWeight: '700',
      color: theme.colors.textInverse,
    },
    dailyDescription: {
      fontSize: theme.fontSize.sm,
      color: theme.colors.textInverse,
      opacity: 0.8,
    },
    freeBadge: {
      backgroundColor: 'rgba(255,255,255,0.2)',
      borderRadius: theme.borderRadius.sm,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
    },
    freeText: {
      fontSize: theme.fontSize.sm,
      fontWeight: '800',
      color: theme.colors.textInverse,
    },
    packGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.md,
    },
    packCard: {
      width: '47%',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.lg,
      padding: theme.spacing.lg,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    packCardDisabled: {
      opacity: 0.5,
    },
    packLoading: {
      paddingVertical: theme.spacing.xxl,
    },
    packIcon: {
      width: 64,
      height: 64,
      borderRadius: theme.borderRadius.lg,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: theme.spacing.md,
    },
    packIconText: {
      fontSize: 28,
    },
    packName: {
      fontSize: theme.fontSize.md,
      fontWeight: '700',
      color: theme.colors.text,
      textAlign: 'center',
    },
    packCardCount: {
      fontSize: theme.fontSize.xs,
      color: theme.colors.textSecondary,
      marginTop: 2,
    },
    guaranteeBadge: {
      backgroundColor: theme.colors.accent + '20',
      borderRadius: theme.borderRadius.sm,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2,
      marginTop: theme.spacing.sm,
    },
    guaranteeText: {
      fontSize: 10,
      fontWeight: '600',
      color: theme.colors.accent,
    },
    costContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: theme.spacing.md,
      gap: 4,
    },
    costIcon: {
      fontSize: theme.fontSize.sm,
    },
    costValue: {
      fontSize: theme.fontSize.lg,
      fontWeight: '800',
      color: theme.colors.text,
    },
    costInsufficient: {
      color: theme.colors.error,
    },
  });
}
