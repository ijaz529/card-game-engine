import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';
import { useTheme, useSocket } from '@card-game/mobile';

interface MatchmakingScreenProps {
  deckSize: number;
  formatKey: string;
  disabledCardIds?: string[];
  onMatchFound: (data: {
    matchId: string;
    opponent: { userId: string; username: string };
  }) => void;
  onCancel: () => void;
  onTimeout: () => void;
}

export function MatchmakingScreen({
  deckSize,
  formatKey,
  disabledCardIds = [],
  onMatchFound,
  onCancel,
  onTimeout,
}: MatchmakingScreenProps) {
  const theme = useTheme();
  const { socket, connected } = useSocket({ namespace: 'matchmaking' });

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [queuePosition, setQueuePosition] = useState<number | null>(null);
  const [matchData, setMatchData] = useState<{
    matchId: string;
    opponent: { userId: string; username: string };
  } | null>(null);

  // VS animation values
  const playerSlide = useRef(new Animated.Value(-Dimensions.get('window').width)).current;
  const opponentSlide = useRef(new Animated.Value(Dimensions.get('window').width)).current;
  const vsScale = useRef(new Animated.Value(0)).current;

  // Pulse animation for searching indicator
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Elapsed time counter
  useEffect(() => {
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Pulse animation loop
  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  // Start searching when socket connects
  useEffect(() => {
    if (!socket || !connected) return;

    socket.emit('matchmaking:search', {
      deckSize,
      formatKey,
      disabledCardIds,
    });

    const handleSearching = (data: { position: number; queueSize: number }) => {
      setQueuePosition(data.position);
    };

    const handleFound = (data: {
      matchId: string;
      opponent: { userId: string; username: string };
    }) => {
      setMatchData(data);
      playVsAnimation(() => onMatchFound(data));
    };

    const handleTimeout = () => {
      onTimeout();
    };

    socket.on('matchmaking:searching', handleSearching);
    socket.on('matchmaking:found', handleFound);
    socket.on('matchmaking:timeout', handleTimeout);

    return () => {
      socket.off('matchmaking:searching', handleSearching);
      socket.off('matchmaking:found', handleFound);
      socket.off('matchmaking:timeout', handleTimeout);
    };
  }, [socket, connected, deckSize, formatKey, disabledCardIds, onMatchFound, onTimeout]);

  const playVsAnimation = useCallback(
    (onComplete: () => void) => {
      Animated.parallel([
        Animated.spring(playerSlide, {
          toValue: 0,
          tension: 50,
          friction: 8,
          useNativeDriver: true,
        }),
        Animated.spring(opponentSlide, {
          toValue: 0,
          tension: 50,
          friction: 8,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(300),
          Animated.spring(vsScale, {
            toValue: 1,
            tension: 80,
            friction: 6,
            useNativeDriver: true,
          }),
        ]),
      ]).start(() => {
        setTimeout(onComplete, 1000);
      });
    },
    [playerSlide, opponentSlide, vsScale],
  );

  const handleCancel = useCallback(() => {
    socket?.emit('matchmaking:cancel');
    onCancel();
  }, [socket, onCancel]);

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // VS animation overlay when match is found
  if (matchData) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.vsContainer}>
          {/* Player slides in from left */}
          <Animated.View
            style={[
              styles.vsPlayer,
              { transform: [{ translateX: playerSlide }] },
            ]}
          >
            <View style={[styles.playerAvatar, { backgroundColor: theme.colors.primary }]}>
              <Text style={styles.avatarText}>YOU</Text>
            </View>
          </Animated.View>

          {/* VS text */}
          <Animated.View
            style={[
              styles.vsTextContainer,
              { transform: [{ scale: vsScale }] },
            ]}
          >
            <Text style={[styles.vsText, { color: theme.colors.accent }]}>VS</Text>
          </Animated.View>

          {/* Opponent slides in from right */}
          <Animated.View
            style={[
              styles.vsPlayer,
              { transform: [{ translateX: opponentSlide }] },
            ]}
          >
            <View style={[styles.playerAvatar, { backgroundColor: theme.colors.secondary }]}>
              <Text style={styles.avatarText}>
                {matchData.opponent.username.slice(0, 3).toUpperCase()}
              </Text>
            </View>
            <Text style={[styles.opponentName, { color: theme.colors.text }]}>
              {matchData.opponent.username}
            </Text>
          </Animated.View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.content}>
        {/* Searching indicator */}
        <Animated.View
          style={[
            styles.searchIndicator,
            {
              backgroundColor: theme.colors.primary,
              transform: [{ scale: pulseAnim }],
            },
          ]}
        >
          <Text style={styles.searchIcon}>?</Text>
        </Animated.View>

        <Text style={[styles.searchingText, { color: theme.colors.text }]}>
          Finding opponent...
        </Text>

        {/* Elapsed time */}
        <Text style={[styles.elapsedTime, { color: theme.colors.textSecondary }]}>
          {formatTime(elapsedSeconds)}
        </Text>

        {/* Queue position */}
        {queuePosition !== null && (
          <Text style={[styles.queuePosition, { color: theme.colors.textSecondary }]}>
            Queue position: {queuePosition}
          </Text>
        )}

        {/* Format info */}
        <View style={[styles.infoBox, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.infoLabel, { color: theme.colors.textSecondary }]}>
            Format
          </Text>
          <Text style={[styles.infoValue, { color: theme.colors.text }]}>
            {formatKey}
          </Text>
          <Text style={[styles.infoLabel, { color: theme.colors.textSecondary }]}>
            Deck Size
          </Text>
          <Text style={[styles.infoValue, { color: theme.colors.text }]}>
            {deckSize} cards
          </Text>
        </View>

        {/* Cancel button */}
        <TouchableOpacity
          style={[styles.cancelButton, { borderColor: theme.colors.error }]}
          onPress={handleCancel}
        >
          <Text style={[styles.cancelText, { color: theme.colors.error }]}>
            Cancel
          </Text>
        </TouchableOpacity>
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
  },
  searchIndicator: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  searchIcon: {
    fontSize: 32,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  searchingText: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 8,
  },
  elapsedTime: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 4,
  },
  queuePosition: {
    fontSize: 14,
    marginBottom: 24,
  },
  infoBox: {
    borderRadius: 12,
    padding: 16,
    width: '100%',
    marginBottom: 32,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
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
  // VS Animation styles
  vsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  vsPlayer: {
    alignItems: 'center',
  },
  playerAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  vsTextContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  vsText: {
    fontSize: 36,
    fontWeight: '900',
  },
  opponentName: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
  },
});
