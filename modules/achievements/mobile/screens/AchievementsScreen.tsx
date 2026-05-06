import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {
  AchievementDefinition,
  AchievementTier,
  AchievementTierDefinition,
} from '@card-game/core';
import { useTheme, getApi } from '@card-game/mobile';

interface AchievementEntry {
  definition: AchievementDefinition;
  currentValue: number;
  claimedTier: AchievementTier | null;
  nextTier: AchievementTierDefinition | null;
}

const TIER_ORDER: AchievementTier[] = ['bronze', 'silver', 'gold', 'platinum'];

const TIER_COLORS: Record<AchievementTier, string> = {
  bronze: '#CD7F32',
  silver: '#C0C0C0',
  gold: '#FFD700',
  platinum: '#E5E4E2',
};

const TIER_LABELS: Record<AchievementTier, string> = {
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
  platinum: 'Platinum',
};

export function AchievementsScreen() {
  const theme = useTheme();
  const [achievements, setAchievements] = useState<AchievementEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState<string | null>(null);

  const fetchAchievements = useCallback(async () => {
    try {
      const api = getApi();
      const response = await api.get('/achievements');
      setAchievements(response.data.achievements);
    } catch (error) {
      console.warn('[AchievementsScreen] Failed to fetch:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAchievements();
  }, [fetchAchievements]);

  const handleClaim = useCallback(
    async (key: string, tier: AchievementTier) => {
      setClaiming(key);
      try {
        const api = getApi();
        const response = await api.post(`/achievements/${key}/claim`, { tier });
        const result = response.data;

        Alert.alert(
          'Reward Claimed!',
          `${TIER_LABELS[tier]} tier: +${result.coinReward} coins${
            result.packReward ? ` + ${result.packReward} pack` : ''
          }${result.xpReward ? ` + ${result.xpReward} XP` : ''}`,
        );

        // Refresh
        await fetchAchievements();
      } catch (error: any) {
        Alert.alert(
          'Error',
          error?.response?.data?.message || 'Failed to claim reward',
        );
      } finally {
        setClaiming(null);
      }
    },
    [fetchAchievements],
  );

  const renderTierBadges = (entry: AchievementEntry) => {
    const { definition, claimedTier } = entry;
    const claimedIndex = claimedTier ? TIER_ORDER.indexOf(claimedTier) : -1;

    return (
      <View style={styles.tierBadgesRow}>
        {definition.tiers.map((tierDef) => {
          const tierIndex = TIER_ORDER.indexOf(tierDef.tier);
          const isClaimed = tierIndex <= claimedIndex;
          const color = TIER_COLORS[tierDef.tier];

          return (
            <View
              key={tierDef.tier}
              style={[
                styles.tierBadge,
                {
                  backgroundColor: isClaimed ? color : color + '30',
                  borderColor: color,
                },
              ]}
            >
              <Text
                style={[
                  styles.tierBadgeText,
                  { color: isClaimed ? '#FFFFFF' : color },
                ]}
              >
                {TIER_LABELS[tierDef.tier][0]}
              </Text>
            </View>
          );
        })}
      </View>
    );
  };

  const renderProgressBar = (entry: AchievementEntry) => {
    const { currentValue, nextTier } = entry;
    if (!nextTier) {
      // All tiers completed
      return (
        <View style={styles.progressContainer}>
          <View
            style={[
              styles.progressBar,
              { backgroundColor: theme.colors.surface },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: theme.colors.success,
                  width: '100%',
                },
              ]}
            />
          </View>
          <Text
            style={[styles.progressText, { color: theme.colors.textSecondary }]}
          >
            Complete!
          </Text>
        </View>
      );
    }

    const progress = Math.min(currentValue / nextTier.target, 1);
    const percentage = Math.round(progress * 100);

    return (
      <View style={styles.progressContainer}>
        <View
          style={[
            styles.progressBar,
            { backgroundColor: theme.colors.surface },
          ]}
        >
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor: TIER_COLORS[nextTier.tier],
                width: `${percentage}%`,
              },
            ]}
          />
        </View>
        <Text
          style={[styles.progressText, { color: theme.colors.textSecondary }]}
        >
          {currentValue}/{nextTier.target}
        </Text>
      </View>
    );
  };

  const renderAchievement = ({ item }: { item: AchievementEntry }) => {
    const { definition, currentValue, nextTier } = item;
    const canClaim =
      nextTier != null && currentValue >= nextTier.target;

    return (
      <View
        style={[
          styles.achievementCard,
          { backgroundColor: theme.colors.surface },
        ]}
      >
        <View style={styles.achievementHeader}>
          {/* Icon */}
          <View
            style={[
              styles.iconContainer,
              { backgroundColor: theme.colors.primary + '15' },
            ]}
          >
            <Text style={styles.iconText}>{definition.icon}</Text>
          </View>

          {/* Info */}
          <View style={styles.achievementInfo}>
            <Text style={[styles.achievementName, { color: theme.colors.text }]}>
              {definition.name}
            </Text>
            <Text
              style={[
                styles.achievementDesc,
                { color: theme.colors.textSecondary },
              ]}
            >
              {definition.description}
            </Text>
          </View>
        </View>

        {/* Tier badges */}
        {renderTierBadges(item)}

        {/* Progress bar */}
        {renderProgressBar(item)}

        {/* Claim button */}
        {canClaim && nextTier && (
          <TouchableOpacity
            style={[
              styles.claimButton,
              { backgroundColor: TIER_COLORS[nextTier.tier] },
            ]}
            onPress={() => handleClaim(definition.key, nextTier.tier)}
            disabled={claiming === definition.key}
          >
            {claiming === definition.key ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.claimButtonText}>
                Claim {TIER_LABELS[nextTier.tier]} Reward
              </Text>
            )}
          </TouchableOpacity>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <FlatList
        data={achievements}
        renderItem={renderAchievement}
        keyExtractor={(item) => item.definition.key}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text
              style={[styles.emptyText, { color: theme.colors.textSecondary }]}
            >
              No achievements available
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 16,
  },
  separator: {
    height: 12,
  },
  achievementCard: {
    borderRadius: 14,
    padding: 16,
  },
  achievementHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  iconText: {
    fontSize: 22,
  },
  achievementInfo: {
    flex: 1,
  },
  achievementName: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  achievementDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  tierBadgesRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  tierBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tierBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  progressBar: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
    minWidth: 60,
    textAlign: 'right',
  },
  claimButton: {
    marginTop: 12,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  claimButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  emptyContainer: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
});
