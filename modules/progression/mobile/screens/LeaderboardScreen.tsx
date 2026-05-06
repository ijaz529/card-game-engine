import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { DivisionDefinition } from '@card-game/core';
import { useTheme, useGameConfig, getApi } from '@card-game/mobile';

interface LeaderboardEntry {
  id: string;
  userId: string;
  username?: string;
  trophiesEarned: number;
  wins: number;
  losses: number;
  matchesPlayed: number;
  startDivision: number;
}

type TabKey = 'global' | 'division';

interface LeaderboardScreenProps {
  currentUserId: string;
}

export function LeaderboardScreen({ currentUserId }: LeaderboardScreenProps) {
  const theme = useTheme();
  const config = useGameConfig();

  const [activeTab, setActiveTab] = useState<TabKey>('global');
  const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const divisions: DivisionDefinition[] = config.progression?.divisions ?? [];

  const fetchLeaderboard = useCallback(async () => {
    setLoading(true);
    try {
      const api = getApi();
      const params: Record<string, string> = {};
      if (activeTab === 'division' && selectedDivision != null) {
        params.division = String(selectedDivision);
      }
      const response = await api.get('/progression/leaderboard', { params });
      setEntries(response.data);
    } catch (error) {
      console.warn('[LeaderboardScreen] Failed to fetch leaderboard:', error);
    } finally {
      setLoading(false);
    }
  }, [activeTab, selectedDivision]);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  // Auto-select first division when switching to division tab
  useEffect(() => {
    if (activeTab === 'division' && selectedDivision == null && divisions.length > 0) {
      setSelectedDivision(divisions[0].level);
    }
  }, [activeTab, selectedDivision, divisions]);

  const getDivisionInfo = (level: number): DivisionDefinition | undefined => {
    return divisions.find((d) => d.level === level);
  };

  const renderEntry = ({
    item,
    index,
  }: {
    item: LeaderboardEntry;
    index: number;
  }) => {
    const rank = index + 1;
    const isCurrentUser = item.userId === currentUserId;
    const divInfo = getDivisionInfo(item.startDivision);

    return (
      <View
        style={[
          styles.entryRow,
          {
            backgroundColor: isCurrentUser
              ? theme.colors.primary + '15'
              : theme.colors.surface,
            borderLeftColor: isCurrentUser ? theme.colors.primary : 'transparent',
            borderLeftWidth: isCurrentUser ? 3 : 0,
          },
        ]}
      >
        {/* Rank */}
        <View style={styles.rankContainer}>
          <Text
            style={[
              styles.rankText,
              {
                color:
                  rank <= 3 ? theme.colors.accent : theme.colors.textSecondary,
                fontWeight: rank <= 3 ? '800' : '600',
              },
            ]}
          >
            {rank}
          </Text>
        </View>

        {/* Player info */}
        <View style={styles.playerInfoContainer}>
          <Text
            style={[
              styles.playerName,
              {
                color: theme.colors.text,
                fontWeight: isCurrentUser ? '700' : '500',
              },
            ]}
            numberOfLines={1}
          >
            {item.username ?? item.userId}
          </Text>
          {divInfo && (
            <Text
              style={[styles.divisionLabel, { color: divInfo.color || theme.colors.textSecondary }]}
            >
              {divInfo.icon} {divInfo.name}
            </Text>
          )}
        </View>

        {/* Stats */}
        <View style={styles.statsContainer}>
          <Text style={[styles.trophyCount, { color: theme.colors.accent }]}>
            {item.trophiesEarned}
          </Text>
          <Text
            style={[styles.winLoss, { color: theme.colors.textSecondary }]}
          >
            {item.wins}W {item.losses}L
          </Text>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      {/* Tab bar */}
      <View style={[styles.tabBar, { backgroundColor: theme.colors.surface }]}>
        {(['global', 'division'] as TabKey[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[
              styles.tab,
              {
                borderBottomColor:
                  activeTab === tab ? theme.colors.primary : 'transparent',
              },
            ]}
            onPress={() => setActiveTab(tab)}
          >
            <Text
              style={[
                styles.tabText,
                {
                  color:
                    activeTab === tab
                      ? theme.colors.primary
                      : theme.colors.textSecondary,
                },
              ]}
            >
              {tab === 'global' ? 'Global' : 'Division'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Division selector */}
      {activeTab === 'division' && divisions.length > 0 && (
        <View style={styles.divisionSelector}>
          <FlatList
            data={divisions}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.divisionChips}
            keyExtractor={(item) => String(item.level)}
            renderItem={({ item }) => {
              const selected = selectedDivision === item.level;
              return (
                <TouchableOpacity
                  style={[
                    styles.divisionChip,
                    {
                      backgroundColor: selected
                        ? theme.colors.primary
                        : theme.colors.surface,
                      borderColor: selected
                        ? theme.colors.primary
                        : theme.colors.border,
                    },
                  ]}
                  onPress={() => setSelectedDivision(item.level)}
                >
                  <Text
                    style={[
                      styles.divisionChipText,
                      {
                        color: selected
                          ? '#FFFFFF'
                          : theme.colors.text,
                      },
                    ]}
                  >
                    {item.icon} {item.name}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      )}

      {/* Leaderboard list */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={entries}
          renderItem={renderEntry}
          keyExtractor={(item) => item.id || item.userId}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => (
            <View style={[styles.separator, { backgroundColor: theme.colors.border }]} />
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text
                style={[styles.emptyText, { color: theme.colors.textSecondary }]}
              >
                No players found
              </Text>
            </View>
          }
        />
      )}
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
  tabBar: {
    flexDirection: 'row',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 3,
  },
  tabText: {
    fontSize: 15,
    fontWeight: '700',
  },
  divisionSelector: {
    paddingVertical: 10,
  },
  divisionChips: {
    paddingHorizontal: 16,
    gap: 8,
  },
  divisionChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  divisionChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  listContent: {
    paddingVertical: 8,
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rankContainer: {
    width: 36,
    alignItems: 'center',
  },
  rankText: {
    fontSize: 16,
  },
  playerInfoContainer: {
    flex: 1,
    marginLeft: 12,
  },
  playerName: {
    fontSize: 15,
  },
  divisionLabel: {
    fontSize: 11,
    marginTop: 2,
  },
  statsContainer: {
    alignItems: 'flex-end',
  },
  trophyCount: {
    fontSize: 16,
    fontWeight: '700',
  },
  winLoss: {
    fontSize: 11,
    marginTop: 2,
  },
  separator: {
    height: 1,
    marginLeft: 48,
  },
  emptyContainer: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
});
