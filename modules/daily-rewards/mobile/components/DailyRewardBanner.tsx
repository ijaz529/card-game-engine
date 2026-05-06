import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { DailyStreakReward } from '@card-game/core';
import { useTheme, getApi } from '@card-game/mobile';

interface StreakInfo {
  currentStreak: number;
  claimedToday: boolean;
  todayReward: DailyStreakReward | null;
  nextReward: DailyStreakReward | null;
  allRewards: DailyStreakReward[];
}

interface DailyRewardBannerProps {
  /** Callback when a reward is successfully claimed */
  onClaimed?: (reward: DailyStreakReward, newStreak: number) => void;
}

export function DailyRewardBanner({ onClaimed }: DailyRewardBannerProps) {
  const theme = useTheme();
  const [streakInfo, setStreakInfo] = useState<StreakInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);

  const fetchStreak = useCallback(async () => {
    try {
      const api = getApi();
      const response = await api.get('/daily-rewards/streak');
      setStreakInfo(response.data);
    } catch (error) {
      console.warn('[DailyRewardBanner] Failed to fetch streak:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStreak();
  }, [fetchStreak]);

  const handleClaim = useCallback(async () => {
    setClaiming(true);
    try {
      const api = getApi();
      const response = await api.post('/daily-rewards/claim');
      const { reward, newStreak } = response.data;

      // Build reward description
      const parts: string[] = [];
      if (reward.coins) parts.push(`+${reward.coins} coins`);
      if (reward.pack) parts.push(`${reward.pack} pack`);
      if (reward.xp) parts.push(`+${reward.xp} XP`);

      Alert.alert(
        `Day ${newStreak} Reward!`,
        parts.join(', ') || reward.description,
      );

      onClaimed?.(reward, newStreak);
      await fetchStreak();
    } catch (error: any) {
      const message =
        error?.response?.data?.message || 'Failed to claim reward';
      Alert.alert('Error', message);
    } finally {
      setClaiming(false);
    }
  }, [fetchStreak, onClaimed]);

  if (loading) {
    return null; // Don't show banner while loading
  }

  if (!streakInfo) {
    return null;
  }

  const { currentStreak, claimedToday, todayReward } = streakInfo;

  // Build the streak dots (show last 7 days)
  const maxDots = Math.min(streakInfo.allRewards.length, 7);

  return (
    <View
      style={[styles.banner, { backgroundColor: theme.colors.surface }]}
    >
      <View style={styles.topRow}>
        {/* Streak info */}
        <View style={styles.streakInfo}>
          <Text style={[styles.streakLabel, { color: theme.colors.textSecondary }]}>
            Daily Streak
          </Text>
          <Text style={[styles.streakCount, { color: theme.colors.accent }]}>
            {currentStreak} day{currentStreak !== 1 ? 's' : ''}
          </Text>
        </View>

        {/* Claim button or claimed indicator */}
        {claimedToday ? (
          <View
            style={[
              styles.claimedBadge,
              { backgroundColor: theme.colors.success + '15' },
            ]}
          >
            <Text
              style={[styles.claimedText, { color: theme.colors.success }]}
            >
              Claimed
            </Text>
          </View>
        ) : (
          <TouchableOpacity
            style={[
              styles.claimButton,
              { backgroundColor: theme.colors.primary },
            ]}
            onPress={handleClaim}
            disabled={claiming}
          >
            {claiming ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.claimButtonText}>Claim</Text>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Today's reward preview */}
      {todayReward && !claimedToday && (
        <View
          style={[
            styles.rewardPreview,
            { backgroundColor: theme.colors.primary + '10' },
          ]}
        >
          <Text
            style={[styles.rewardText, { color: theme.colors.text }]}
          >
            {todayReward.description}
          </Text>
        </View>
      )}

      {/* Streak dots */}
      <View style={styles.dotsRow}>
        {Array.from({ length: maxDots }, (_, i) => {
          const dayNum = i + 1;
          const isCompleted = dayNum <= currentStreak;
          const isCurrent =
            dayNum === currentStreak + 1 && !claimedToday;

          return (
            <View
              key={dayNum}
              style={[
                styles.dot,
                {
                  backgroundColor: isCompleted
                    ? theme.colors.primary
                    : isCurrent
                      ? theme.colors.accent + '40'
                      : theme.colors.border,
                  borderColor: isCurrent
                    ? theme.colors.accent
                    : 'transparent',
                  borderWidth: isCurrent ? 2 : 0,
                },
              ]}
            >
              {isCompleted && (
                <Text style={styles.dotCheck}>&#10003;</Text>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: 14,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 8,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  streakInfo: {},
  streakLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 2,
  },
  streakCount: {
    fontSize: 20,
    fontWeight: '800',
  },
  claimButton: {
    borderRadius: 10,
    paddingHorizontal: 24,
    paddingVertical: 10,
    minWidth: 80,
    alignItems: 'center',
  },
  claimButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  claimedBadge: {
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  claimedText: {
    fontSize: 13,
    fontWeight: '600',
  },
  rewardPreview: {
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  rewardText: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dotCheck: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
