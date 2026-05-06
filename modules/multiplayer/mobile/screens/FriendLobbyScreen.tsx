import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Share,
  Platform,
} from 'react-native';
import { useTheme, useSocket } from '@card-game/mobile';

interface LobbyPlayer {
  userId: string;
  username: string;
  ready: boolean;
  isHost: boolean;
}

interface FriendLobbyScreenProps {
  /** If provided, joins an existing lobby. If not, creates a new one. */
  lobbyCode?: string;
  deckSize: number;
  formatKey: string;
  onMatchFound: (data: {
    matchId: string;
    /** All players (incl. self) for N-player matches. */
    players?: { userId: string; username: string }[];
    /** First non-self player — kept for 1v1 back-compat. */
    opponent?: { userId: string; username: string };
  }) => void;
  onLeave: () => void;
}

export function FriendLobbyScreen({
  lobbyCode,
  deckSize,
  formatKey,
  onMatchFound,
  onLeave,
}: FriendLobbyScreenProps) {
  const theme = useTheme();
  const { socket, connected } = useSocket({ namespace: 'matchmaking' });

  const [code, setCode] = useState<string | null>(lobbyCode ?? null);
  const [players, setPlayers] = useState<LobbyPlayer[]>([]);
  const [maxPlayers, setMaxPlayers] = useState<number>(2);
  const [isHost, setIsHost] = useState(!lobbyCode);
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);

  // Countdown animation
  const countdownScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!socket || !connected) return;

    if (lobbyCode) {
      // Join existing lobby
      socket.emit('matchmaking:friend:join', { code: lobbyCode });
    } else {
      // Create new lobby
      socket.emit('matchmaking:friend:create', { deckSize, formatKey });
    }

    const handleCreated = (data: {
      code: string;
      lobby: { players: LobbyPlayer[]; maxPlayers?: number };
    }) => {
      setCode(data.code);
      setPlayers(data.lobby.players);
      if (data.lobby.maxPlayers) setMaxPlayers(data.lobby.maxPlayers);
      setIsHost(true);
    };

    const handleJoined = (data: {
      code: string;
      lobby: { players: LobbyPlayer[]; maxPlayers?: number };
    }) => {
      setCode(data.code);
      setPlayers(data.lobby.players);
      if (data.lobby.maxPlayers) setMaxPlayers(data.lobby.maxPlayers);
    };

    const handleLobbyUpdate = (data: { players: LobbyPlayer[]; maxPlayers?: number }) => {
      setPlayers(data.players);
      if (data.maxPlayers) setMaxPlayers(data.maxPlayers);

      // Start countdown only when the lobby is full and everyone is ready.
      const required = data.maxPlayers ?? maxPlayers;
      if (data.players.length === required && data.players.every((p) => p.ready)) {
        startCountdown();
      }
    };

    const handleMatchFound = (data: {
      matchId: string;
      players?: { userId: string; username: string }[];
      opponent?: { userId: string; username: string };
    }) => {
      onMatchFound(data);
    };

    const handleError = (data: { message: string }) => {
      setError(data.message);
    };

    socket.on('matchmaking:friend:created', handleCreated);
    socket.on('matchmaking:friend:joined', handleJoined);
    socket.on('matchmaking:lobby:update', handleLobbyUpdate);
    socket.on('matchmaking:found', handleMatchFound);
    socket.on('matchmaking:friend:error', handleError);

    return () => {
      socket.off('matchmaking:friend:created', handleCreated);
      socket.off('matchmaking:friend:joined', handleJoined);
      socket.off('matchmaking:lobby:update', handleLobbyUpdate);
      socket.off('matchmaking:found', handleMatchFound);
      socket.off('matchmaking:friend:error', handleError);
    };
  }, [socket, connected, lobbyCode, deckSize, formatKey, onMatchFound]);

  const startCountdown = useCallback(() => {
    let count = 3;
    setCountdown(count);

    const interval = setInterval(() => {
      count--;
      if (count <= 0) {
        clearInterval(interval);
        setCountdown(null);
      } else {
        setCountdown(count);
        // Pulse animation
        Animated.sequence([
          Animated.timing(countdownScale, {
            toValue: 1.5,
            duration: 200,
            useNativeDriver: true,
          }),
          Animated.timing(countdownScale, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
        ]).start();
      }
    }, 1000);
  }, [countdownScale]);

  const handleReady = useCallback(() => {
    if (!socket || !code) return;
    socket.emit('matchmaking:lobby:ready', { code });
  }, [socket, code]);

  const handleCopyCode = useCallback(async () => {
    if (!code) return;
    try {
      await Share.share({
        message: `Join my match! Code: ${code}`,
      });
    } catch {
      // Clipboard fallback handled by Share API
    }
  }, [code]);

  // Countdown overlay
  if (countdown !== null) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: theme.colors.background }]}>
        <Animated.Text
          style={[
            styles.countdownText,
            {
              color: theme.colors.accent,
              transform: [{ scale: countdownScale }],
            },
          ]}
        >
          {countdown}
        </Animated.Text>
        <Text style={[styles.countdownLabel, { color: theme.colors.textSecondary }]}>
          Match starting...
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Invite Code */}
      <View style={styles.codeSection}>
        <Text style={[styles.codeLabel, { color: theme.colors.textSecondary }]}>
          Invite Code
        </Text>
        {code ? (
          <TouchableOpacity onPress={handleCopyCode} activeOpacity={0.7}>
            <View style={[styles.codeBox, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <Text style={[styles.codeText, { color: theme.colors.text }]}>
                {code}
              </Text>
              <Text style={[styles.copyHint, { color: theme.colors.primary }]}>
                Tap to share
              </Text>
            </View>
          </TouchableOpacity>
        ) : (
          <Text style={[styles.loadingLabel, { color: theme.colors.textSecondary }]}>
            Creating lobby...
          </Text>
        )}
      </View>

      {/* Match Info */}
      <View style={[styles.infoRow, { backgroundColor: theme.colors.surface }]}>
        <View style={styles.infoPair}>
          <Text style={[styles.infoLabel, { color: theme.colors.textSecondary }]}>Format</Text>
          <Text style={[styles.infoValue, { color: theme.colors.text }]}>{formatKey}</Text>
        </View>
        <View style={styles.infoPair}>
          <Text style={[styles.infoLabel, { color: theme.colors.textSecondary }]}>Deck Size</Text>
          <Text style={[styles.infoValue, { color: theme.colors.text }]}>{deckSize}</Text>
        </View>
      </View>

      {/* Error */}
      {error && (
        <View style={[styles.errorBox, { backgroundColor: theme.colors.error + '20' }]}>
          <Text style={[styles.errorText, { color: theme.colors.error }]}>{error}</Text>
        </View>
      )}

      {/* Player List */}
      <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
        Players ({players.length}/2)
      </Text>

      <View style={styles.playerList}>
        {players.map((player) => (
          <View
            key={player.userId}
            style={[styles.playerRow, { backgroundColor: theme.colors.surface }]}
          >
            <View style={styles.playerLeft}>
              <View
                style={[
                  styles.playerDot,
                  { backgroundColor: player.ready ? theme.colors.success : theme.colors.textSecondary },
                ]}
              />
              <Text style={[styles.playerUsername, { color: theme.colors.text }]}>
                {player.username}
              </Text>
              {player.isHost && (
                <View style={[styles.hostBadge, { backgroundColor: theme.colors.accent + '30' }]}>
                  <Text style={[styles.hostBadgeText, { color: theme.colors.accent }]}>
                    HOST
                  </Text>
                </View>
              )}
            </View>
            <Text
              style={[
                styles.readyStatus,
                { color: player.ready ? theme.colors.success : theme.colors.textSecondary },
              ]}
            >
              {player.ready ? 'Ready' : 'Not Ready'}
            </Text>
          </View>
        ))}

        {/* Empty slots — render one per missing player up to maxPlayers */}
        {Array.from({ length: Math.max(0, maxPlayers - players.length) }).map((_, i) => (
          <View
            key={`empty-${i}`}
            style={[styles.playerRow, styles.emptySlot, { borderColor: theme.colors.border }]}>
            <Text style={[styles.emptySlotText, { color: theme.colors.textSecondary }]}>
              Waiting for player {players.length + i + 1} of {maxPlayers}...
            </Text>
          </View>
        ))}
      </View>

      {/* Action Buttons. Match auto-starts on the server when the lobby
          fills, so no ready/start UI is needed. */}
      <View style={styles.actions}>
        <Text style={[styles.waitingText, { color: theme.colors.textSecondary }]}>
          {players.length < maxPlayers
            ? `Waiting for ${maxPlayers - players.length} more player${maxPlayers - players.length === 1 ? '' : 's'}…`
            : 'Starting match…'}
        </Text>

        <TouchableOpacity
          style={[styles.leaveButton, { borderColor: theme.colors.error }]}
          onPress={onLeave}
        >
          <Text style={[styles.leaveButtonText, { color: theme.colors.error }]}>
            Leave Lobby
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  codeSection: {
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 24,
  },
  codeLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
  },
  codeBox: {
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
  },
  codeText: {
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 6,
  },
  copyHint: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 4,
  },
  loadingLabel: {
    fontSize: 14,
  },
  infoRow: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    justifyContent: 'space-around',
  },
  infoPair: {
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 4,
  },
  errorBox: {
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  playerList: {
    gap: 8,
    marginBottom: 32,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
  },
  playerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  playerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  playerUsername: {
    fontSize: 16,
    fontWeight: '600',
  },
  hostBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  hostBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  readyStatus: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptySlot: {
    borderWidth: 2,
    borderStyle: 'dashed',
    justifyContent: 'center',
  },
  emptySlotText: {
    fontSize: 14,
    fontStyle: 'italic',
  },
  actions: {
    gap: 12,
    marginTop: 'auto',
    paddingBottom: 16,
    alignItems: 'center',
  },
  waitingText: {
    fontSize: 14,
    fontWeight: '600',
    paddingVertical: 16,
  },
  leaveButton: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
  },
  leaveButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  countdownText: {
    fontSize: 96,
    fontWeight: '900',
  },
  countdownLabel: {
    fontSize: 18,
    marginTop: 16,
  },
});
