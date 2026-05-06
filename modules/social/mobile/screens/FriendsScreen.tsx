import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Friend } from '@card-game/core';
import { useTheme, getApi } from '@card-game/mobile';

type TabKey = 'friends' | 'requests';

interface PendingRequest {
  id: string;
  user1Id: string;
  user2Id: string;
  initiatedBy: string;
  status: string;
  createdAt: string;
}

interface FriendsScreenProps {
  currentUserId: string;
  onChallenge?: (friendId: string) => void;
}

export function FriendsScreen({ currentUserId, onChallenge }: FriendsScreenProps) {
  const theme = useTheme();

  const [activeTab, setActiveTab] = useState<TabKey>('friends');
  const [friends, setFriends] = useState<Friend[]>([]);
  const [requests, setRequests] = useState<PendingRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [addUsername, setAddUsername] = useState('');
  const [showAddInput, setShowAddInput] = useState(false);
  const [inviteCode, setInviteCode] = useState<string | null>(null);

  const fetchFriends = useCallback(async () => {
    setLoading(true);
    try {
      const api = getApi();
      const response = await api.get('/friends');
      setFriends(response.data.data);
    } catch (error) {
      console.warn('[FriendsScreen] Failed to fetch friends:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const api = getApi();
      const response = await api.get('/friends/requests');
      setRequests(response.data.data);
    } catch (error) {
      console.warn('[FriendsScreen] Failed to fetch requests:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'friends') {
      fetchFriends();
    } else {
      fetchRequests();
    }
  }, [activeTab, fetchFriends, fetchRequests]);

  const handleSendRequest = useCallback(async () => {
    if (!addUsername.trim()) return;

    try {
      const api = getApi();
      await api.post('/friends/request', {
        toUserId: addUsername.trim(),
        toUsername: addUsername.trim(),
      });
      Alert.alert('Request Sent', `Friend request sent to ${addUsername.trim()}`);
      setAddUsername('');
      setShowAddInput(false);
    } catch (error: any) {
      Alert.alert(
        'Failed',
        error.response?.data?.message || 'Could not send friend request.',
      );
    }
  }, [addUsername]);

  const handleAccept = useCallback(
    async (requestId: string) => {
      try {
        const api = getApi();
        await api.post(`/friends/request/${requestId}/accept`);
        fetchRequests();
      } catch (error: any) {
        Alert.alert('Failed', error.response?.data?.message || 'Could not accept.');
      }
    },
    [fetchRequests],
  );

  const handleDecline = useCallback(
    async (requestId: string) => {
      try {
        const api = getApi();
        await api.post(`/friends/request/${requestId}/decline`);
        fetchRequests();
      } catch (error: any) {
        Alert.alert('Failed', error.response?.data?.message || 'Could not decline.');
      }
    },
    [fetchRequests],
  );

  const handleRemoveFriend = useCallback(
    async (friendId: string) => {
      Alert.alert('Remove Friend', 'Are you sure?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              const api = getApi();
              await api.delete(`/friends/${friendId}`);
              fetchFriends();
            } catch (error: any) {
              Alert.alert('Failed', error.response?.data?.message || 'Could not remove.');
            }
          },
        },
      ]);
    },
    [fetchFriends],
  );

  const renderFriend = ({ item }: { item: Friend }) => (
    <View style={[styles.friendRow, { backgroundColor: theme.colors.surface }]}>
      <View style={styles.friendInfo}>
        <View style={styles.nameRow}>
          <View
            style={[
              styles.onlineIndicator,
              { backgroundColor: item.isOnline ? '#4CAF50' : '#9E9E9E' },
            ]}
          />
          <Text style={[styles.friendName, { color: theme.colors.text }]}>
            {item.username}
          </Text>
        </View>
        <Text style={[styles.friendLevel, { color: theme.colors.textSecondary }]}>
          Level {item.level}
        </Text>
      </View>
      <View style={styles.friendActions}>
        {onChallenge && (
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: theme.colors.primary }]}
            onPress={() => onChallenge(item.userId)}
          >
            <Text style={[styles.actionButtonText, { color: theme.colors.textInverse }]}>
              Challenge
            </Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[styles.actionButton, { borderColor: theme.colors.error, borderWidth: 1 }]}
          onPress={() => handleRemoveFriend(item.userId)}
        >
          <Text style={[styles.actionButtonText, { color: theme.colors.error }]}>
            Remove
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderRequest = ({ item }: { item: PendingRequest }) => {
    const fromId = item.initiatedBy;
    return (
      <View style={[styles.requestRow, { backgroundColor: theme.colors.surface }]}>
        <Text style={[styles.requestText, { color: theme.colors.text }]}>
          Request from {fromId}
        </Text>
        <View style={styles.requestActions}>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: theme.colors.primary }]}
            onPress={() => handleAccept(item.id)}
          >
            <Text style={[styles.actionButtonText, { color: theme.colors.textInverse }]}>
              Accept
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, { borderColor: theme.colors.error, borderWidth: 1 }]}
            onPress={() => handleDecline(item.id)}
          >
            <Text style={[styles.actionButtonText, { color: theme.colors.error }]}>
              Decline
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Tabs */}
      <View style={styles.tabBar}>
        {(['friends', 'requests'] as TabKey[]).map((tab) => (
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
                    activeTab === tab ? theme.colors.primary : theme.colors.textSecondary,
                },
              ]}
            >
              {tab === 'friends' ? 'Friends' : 'Requests'}
              {tab === 'requests' && requests.length > 0 ? ` (${requests.length})` : ''}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Add Friend Input */}
      {showAddInput && (
        <View style={styles.addContainer}>
          <TextInput
            style={[
              styles.addInput,
              {
                backgroundColor: theme.colors.surface,
                color: theme.colors.text,
                borderColor: theme.colors.border,
              },
            ]}
            placeholder="Enter username..."
            placeholderTextColor={theme.colors.textSecondary}
            value={addUsername}
            onChangeText={setAddUsername}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TouchableOpacity
            style={[styles.sendButton, { backgroundColor: theme.colors.primary }]}
            onPress={handleSendRequest}
          >
            <Text style={[styles.sendButtonText, { color: theme.colors.textInverse }]}>
              Send
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Invite Code Display */}
      {inviteCode && (
        <View style={[styles.inviteBox, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.inviteLabel, { color: theme.colors.textSecondary }]}>
            Your Invite Code
          </Text>
          <Text style={[styles.inviteCode, { color: theme.colors.accent }]}>
            {inviteCode}
          </Text>
        </View>
      )}

      {/* Content */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : activeTab === 'friends' ? (
        <FlatList
          data={friends}
          renderItem={renderFriend}
          keyExtractor={(item) => item.userId}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
                No friends yet
              </Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={requests}
          renderItem={renderRequest}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
                No pending requests
              </Text>
            </View>
          }
        />
      )}

      {/* Add Friend FAB */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        onPress={() => setShowAddInput(!showAddInput)}
      >
        <Text style={styles.fabText}>{showAddInput ? 'X' : '+'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 3,
  },
  tabText: {
    fontSize: 15,
    fontWeight: '700',
  },
  addContainer: {
    flexDirection: 'row',
    padding: 16,
    gap: 8,
  },
  addInput: {
    flex: 1,
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 14,
  },
  sendButton: {
    paddingHorizontal: 20,
    borderRadius: 8,
    justifyContent: 'center',
  },
  sendButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  inviteBox: {
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  inviteLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  inviteCode: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 4,
  },
  listContent: {
    padding: 16,
    gap: 8,
  },
  friendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
  },
  friendInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  onlineIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  friendName: {
    fontSize: 15,
    fontWeight: '600',
  },
  friendLevel: {
    fontSize: 12,
    marginTop: 2,
    marginLeft: 18,
  },
  friendActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: '700',
  },
  requestRow: {
    padding: 14,
    borderRadius: 12,
  },
  requestText: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 10,
  },
  requestActions: {
    flexDirection: 'row',
    gap: 8,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  empty: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
  },
});
