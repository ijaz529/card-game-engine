import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  FlatList,
} from 'react-native';
import { useTheme, useSocket } from '@card-game/mobile';

interface TournamentLobbyScreenProps {
  onTournamentStarted: (tournamentId: string) => void;
  onCancel: () => void;
}

interface QueuePlayer {
  username: string;
  isCpu: boolean;
}

export function TournamentLobbyScreen({
  onTournamentStarted,
  onCancel,
}: TournamentLobbyScreenProps) {
  const theme = useTheme();
  const { socket, connected } = useSocket({ namespace: 'tournament' });

  const [queueCount, setQueueCount] = useState(0);
  const [queueSize, setQueueSize] = useState(8);
  const [inQueue, setInQueue] = useState(false);

  // Pulse animation for waiting indicator
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
    );
    if (inQueue) pulse.start();
    return () => pulse.stop();
  }, [pulseAnim, inQueue]);

  // Socket listeners
  useEffect(() => {
    if (!socket || !connected) return;

    const handleQueueCount = (data: { count: number; size: number }) => {
      setQueueCount(data.count);
      setQueueSize(data.size);
    };

    const handleQueueUpdate = (data: {
      position: number;
      total: number;
      size: number;
    }) => {
      setQueueCount(data.total);
      setQueueSize(data.size);
    };

    const handleStarted = (data: { tournamentId: string }) => {
      onTournamentStarted(data.tournamentId);
    };

    const handleQueueLeft = () => {
      setInQueue(false);
    };

    socket.on('tournament:queue-count', handleQueueCount);
    socket.on('tournament:queue-update', handleQueueUpdate);
    socket.on('tournament:started', handleStarted);
    socket.on('tournament:queue-left', handleQueueLeft);

    return () => {
      socket.off('tournament:queue-count', handleQueueCount);
      socket.off('tournament:queue-update', handleQueueUpdate);
      socket.off('tournament:started', handleStarted);
      socket.off('tournament:queue-left', handleQueueLeft);
    };
  }, [socket, connected, onTournamentStarted]);

  const handleJoinQueue = useCallback(() => {
    if (!socket || !connected) return;
    socket.emit('tournament:join-queue');
    setInQueue(true);
  }, [socket, connected]);

  const handleLeaveQueue = useCallback(() => {
    if (!socket || !connected) return;
    socket.emit('tournament:leave-queue');
    setInQueue(false);
    onCancel();
  }, [socket, connected, onCancel]);

  // Build avatar slots
  const slots: QueuePlayer[] = [];
  for (let i = 0; i < queueSize; i++) {
    if (i < queueCount) {
      slots.push({ username: `P${i + 1}`, isCpu: false });
    } else {
      slots.push({ username: '', isCpu: false });
    }
  }

  const renderSlot = ({ item, index }: { item: QueuePlayer; index: number }) => {
    const filled = index < queueCount;
    return (
      <View
        style={[
          styles.avatarSlot,
          {
            backgroundColor: filled ? theme.colors.primary : theme.colors.surface,
            borderColor: filled ? theme.colors.primary : theme.colors.border,
          },
        ]}
      >
        {filled ? (
          <Text style={styles.avatarText}>{item.username}</Text>
        ) : (
          <Text style={[styles.emptySlotText, { color: theme.colors.textSecondary }]}>
            ?
          </Text>
        )}
      </View>
    );
  };

  const cpuFillCount = Math.max(0, queueSize - queueCount);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.content}>
        {/* Title */}
        <Text style={[styles.title, { color: theme.colors.text }]}>
          Tournament
        </Text>

        {inQueue ? (
          <>
            {/* Waiting indicator */}
            <Animated.View
              style={[
                styles.waitingIndicator,
                {
                  backgroundColor: theme.colors.primary,
                  transform: [{ scale: pulseAnim }],
                },
              ]}
            >
              <Text style={styles.waitingIcon}>T</Text>
            </Animated.View>

            <Text style={[styles.waitingText, { color: theme.colors.text }]}>
              Waiting for players...
            </Text>

            {/* Player count */}
            <Text style={[styles.countText, { color: theme.colors.accent }]}>
              {queueCount}/{queueSize}
            </Text>

            {/* Player avatars grid */}
            <FlatList
              data={slots}
              renderItem={renderSlot}
              keyExtractor={(_, i) => String(i)}
              numColumns={4}
              columnWrapperStyle={styles.avatarRow}
              contentContainerStyle={styles.avatarGrid}
              scrollEnabled={false}
            />

            {/* CPU fill indicator */}
            {cpuFillCount > 0 && queueCount > 0 && (
              <Text
                style={[styles.cpuFillText, { color: theme.colors.textSecondary }]}
              >
                {cpuFillCount} slot{cpuFillCount !== 1 ? 's' : ''} will be filled by
                CPU if timeout expires
              </Text>
            )}

            {/* Cancel button */}
            <TouchableOpacity
              style={[styles.cancelButton, { borderColor: theme.colors.error }]}
              onPress={handleLeaveQueue}
            >
              <Text style={[styles.cancelText, { color: theme.colors.error }]}>
                Leave Queue
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            {/* Info card */}
            <View
              style={[styles.infoCard, { backgroundColor: theme.colors.surface }]}
            >
              <Text style={[styles.infoTitle, { color: theme.colors.text }]}>
                8-Player Bracket
              </Text>
              <Text
                style={[styles.infoDesc, { color: theme.colors.textSecondary }]}
              >
                Compete in a single-elimination tournament. Quarter-finals,
                semi-finals, and the grand final. Win prizes based on your
                placement!
              </Text>
            </View>

            {/* Join button */}
            <TouchableOpacity
              style={[
                styles.joinButton,
                { backgroundColor: theme.colors.primary },
              ]}
              onPress={handleJoinQueue}
              disabled={!connected}
            >
              <Text style={styles.joinText}>Join Queue</Text>
            </TouchableOpacity>

            {/* Back button */}
            <TouchableOpacity
              style={[styles.backButton, { borderColor: theme.colors.border }]}
              onPress={onCancel}
            >
              <Text style={[styles.backText, { color: theme.colors.textSecondary }]}>
                Back
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 32,
    width: '100%',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 24,
  },
  waitingIndicator: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  waitingIcon: {
    fontSize: 28,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  waitingText: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  countText: {
    fontSize: 32,
    fontWeight: '800',
    marginBottom: 20,
  },
  avatarGrid: {
    marginBottom: 16,
  },
  avatarRow: {
    gap: 12,
    marginBottom: 12,
    justifyContent: 'center',
  },
  avatarSlot: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptySlotText: {
    fontSize: 20,
    fontWeight: '600',
  },
  cpuFillText: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 24,
    paddingHorizontal: 16,
  },
  cancelButton: {
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: 48,
    paddingVertical: 14,
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '700',
  },
  infoCard: {
    borderRadius: 16,
    padding: 20,
    width: '100%',
    marginBottom: 24,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  infoDesc: {
    fontSize: 14,
    lineHeight: 20,
  },
  joinButton: {
    borderRadius: 12,
    paddingHorizontal: 48,
    paddingVertical: 16,
    width: '100%',
    alignItems: 'center',
    marginBottom: 12,
  },
  joinText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  backButton: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 48,
    paddingVertical: 14,
    width: '100%',
    alignItems: 'center',
  },
  backText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
