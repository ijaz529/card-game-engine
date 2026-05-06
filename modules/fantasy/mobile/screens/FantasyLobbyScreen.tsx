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
import { FantasyContest } from '@card-game/core';
import { useTheme, useGameConfig, getApi } from '@card-game/mobile';

interface FantasyLobbyScreenProps {
  onEnterContest: (contestId: string, entryId: string) => void;
}

export function FantasyLobbyScreen({ onEnterContest }: FantasyLobbyScreenProps) {
  const theme = useTheme();
  const config = useGameConfig();

  const [contests, setContests] = useState<FantasyContest[]>([]);
  const [loading, setLoading] = useState(false);
  const [entering, setEntering] = useState<string | null>(null);

  const currencyIcon = config.economy?.currency.icon ?? '';

  const fetchContests = useCallback(async () => {
    setLoading(true);
    try {
      const api = getApi();
      const response = await api.get('/fantasy/contests', {
        params: { status: 'open' },
      });
      setContests(response.data.data);
    } catch (error) {
      console.warn('[FantasyLobby] Failed to fetch contests:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchContests();
  }, [fetchContests]);

  const handleEnter = useCallback(
    async (contest: FantasyContest) => {
      setEntering(contest.id);
      try {
        const api = getApi();
        const response = await api.post(`/fantasy/contests/${contest.id}/enter`);
        const entry = response.data.data;
        onEnterContest(contest.id, entry.id);
      } catch (error: any) {
        Alert.alert(
          'Entry Failed',
          error.response?.data?.message || 'Could not enter contest.',
        );
      } finally {
        setEntering(null);
      }
    },
    [onEnterContest],
  );

  const formatCountdown = (date: Date | string): string => {
    const target = new Date(date);
    const now = new Date();
    const diff = target.getTime() - now.getTime();

    if (diff <= 0) return 'Locked';

    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 24) {
      const days = Math.floor(hours / 24);
      return `${days}d ${hours % 24}h`;
    }
    return `${hours}h ${minutes}m`;
  };

  const renderContest = ({ item }: { item: FantasyContest }) => {
    const isEntering = entering === item.id;
    const isFull = item.entryCount >= item.maxEntries;
    const fillPercent = Math.min(100, (item.entryCount / item.maxEntries) * 100);

    return (
      <View style={[styles.contestCard, { backgroundColor: theme.colors.surface }]}>
        {/* Title */}
        <Text style={[styles.contestTitle, { color: theme.colors.text }]}>
          {item.title}
        </Text>

        {item.description ? (
          <Text style={[styles.contestDesc, { color: theme.colors.textSecondary }]}>
            {item.description}
          </Text>
        ) : null}

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
              Entry Fee
            </Text>
            <Text style={[styles.statValue, { color: theme.colors.text }]}>
              {item.entryFee > 0 ? `${currencyIcon} ${item.entryFee.toLocaleString()}` : 'Free'}
            </Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
              Prize Pool
            </Text>
            <Text style={[styles.statValue, { color: theme.colors.accent }]}>
              {currencyIcon} {item.prizePool.toLocaleString()}
            </Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
              Deadline
            </Text>
            <Text style={[styles.statValue, { color: theme.colors.text }]}>
              {formatCountdown(item.lockTime)}
            </Text>
          </View>
        </View>

        {/* Entry Count Bar */}
        <View style={styles.entryBarContainer}>
          <View style={[styles.entryBarBg, { backgroundColor: theme.colors.border }]}>
            <View
              style={[
                styles.entryBarFill,
                {
                  backgroundColor: isFull ? theme.colors.error : theme.colors.primary,
                  width: `${fillPercent}%`,
                },
              ]}
            />
          </View>
          <Text style={[styles.entryCountText, { color: theme.colors.textSecondary }]}>
            {item.entryCount} / {item.maxEntries} entries
          </Text>
        </View>

        {/* Enter Button */}
        <TouchableOpacity
          style={[
            styles.enterButton,
            {
              backgroundColor: isFull ? theme.colors.border : theme.colors.primary,
              opacity: isEntering ? 0.6 : 1,
            },
          ]}
          onPress={() => handleEnter(item)}
          disabled={isFull || isEntering}
        >
          {isEntering ? (
            <ActivityIndicator color={theme.colors.textInverse} size="small" />
          ) : (
            <Text style={[styles.enterButtonText, { color: theme.colors.textInverse }]}>
              {isFull ? 'Full' : 'Enter Contest'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  if (loading && contests.length === 0) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <FlatList
        data={contests}
        renderItem={renderContest}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <Text style={[styles.header, { color: theme.colors.text }]}>
            Fantasy Contests
          </Text>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
              No contests available right now
            </Text>
          </View>
        }
        onRefresh={fetchContests}
        refreshing={loading}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  header: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 8,
  },
  contestCard: {
    borderRadius: 14,
    padding: 16,
  },
  contestTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 4,
  },
  contestDesc: {
    fontSize: 13,
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  statItem: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '500',
    marginBottom: 2,
  },
  statValue: {
    fontSize: 15,
    fontWeight: '700',
  },
  entryBarContainer: {
    marginBottom: 14,
  },
  entryBarBg: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 4,
  },
  entryBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  entryCountText: {
    fontSize: 11,
    textAlign: 'center',
  },
  enterButton: {
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  enterButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  empty: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
});
