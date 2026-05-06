import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { useTheme } from '@card-game/mobile';

interface FriendEntryScreenProps {
  /**
   * Called when the user taps CREATE GAME. The host has no code yet —
   * navigate to FriendLobbyScreen with `lobbyCode` undefined so the lobby
   * emits `matchmaking:friend:create` and receives a generated code.
   */
  onCreate: () => void;
  /**
   * Called when the user submits a 6-character code. Navigate to
   * FriendLobbyScreen with `lobbyCode` set so the lobby emits
   * `matchmaking:friend:join`.
   */
  onJoin: (code: string) => void;
}

/**
 * Friends-mode entry screen — mirrors the wrestling-cards pattern:
 *   create game → generate code → share → join with code.
 *
 * Drop-in for any game built on the framework. Uppercase 6-char alphanumeric
 * codes match the server's `generateLobbyCode()` charset.
 */
export function FriendEntryScreen({ onCreate, onJoin }: FriendEntryScreenProps) {
  const theme = useTheme();
  const [code, setCode] = useState('');

  const handleJoin = useCallback(() => {
    const trimmed = code.trim().toUpperCase().replace(/\s/g, '');
    if (trimmed.length !== 6) return;
    onJoin(trimmed);
  }, [code, onJoin]);

  const styles = createStyles(theme);
  const canJoin = code.trim().length === 6;

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: theme.colors.text }]}>
        Friends
      </Text>

      <TouchableOpacity
        style={[styles.createBtn, { backgroundColor: theme.colors.primary }]}
        activeOpacity={0.85}
        onPress={onCreate}>
        <Text style={[styles.createBtnText, { color: theme.colors.background }]}>
          CREATE GAME
        </Text>
        <Text style={[styles.createBtnSub, { color: theme.colors.background, opacity: 0.75 }]}>
          Generate a code to share
        </Text>
      </TouchableOpacity>

      <View style={styles.orRow}>
        <View style={[styles.orLine, { backgroundColor: theme.colors.border }]} />
        <Text style={[styles.orText, { color: theme.colors.textSecondary }]}>OR</Text>
        <View style={[styles.orLine, { backgroundColor: theme.colors.border }]} />
      </View>

      <Text style={[styles.codeLabel, { color: theme.colors.textSecondary }]}>
        JOIN WITH CODE
      </Text>
      <View style={styles.codeRow}>
        <TextInput
          style={[
            styles.codeInput,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              color: theme.colors.text,
            },
          ]}
          placeholder="ENTER 6-CHAR CODE"
          placeholderTextColor={theme.colors.textSecondary}
          value={code}
          onChangeText={(t) => setCode(t.toUpperCase().replace(/\s/g, ''))}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={6}
          returnKeyType="join"
          onSubmitEditing={handleJoin}
        />
        <TouchableOpacity
          style={[
            styles.joinBtn,
            {
              backgroundColor: canJoin ? theme.colors.primary : theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
          disabled={!canJoin}
          activeOpacity={0.85}
          onPress={handleJoin}>
          <Text style={[
            styles.joinBtnText,
            { color: canJoin ? theme.colors.background : theme.colors.textSecondary },
          ]}>
            JOIN
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function createStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    container: {
      padding: 24,
      gap: 18,
    },
    title: {
      fontSize: 24,
      fontWeight: '900',
      letterSpacing: 2,
      textAlign: 'center',
      marginBottom: 8,
    },
    createBtn: {
      height: 56,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    createBtnText: {
      fontSize: 16,
      fontWeight: '900',
      letterSpacing: 2,
    },
    createBtnSub: {
      fontSize: 12,
      fontWeight: '600',
      marginTop: 2,
    },
    orRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    orLine: { flex: 1, height: 1 },
    orText: {
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 2,
    },
    codeLabel: {
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 2,
    },
    codeRow: {
      flexDirection: 'row',
      gap: 8,
    },
    codeInput: {
      flex: 1,
      height: 52,
      borderRadius: 12,
      borderWidth: 1,
      paddingHorizontal: 16,
      fontSize: 18,
      fontWeight: '800',
      letterSpacing: 4,
      textAlign: 'center',
    },
    joinBtn: {
      width: 96,
      height: 52,
      borderRadius: 12,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    joinBtnText: {
      fontSize: 16,
      fontWeight: '900',
      letterSpacing: 2,
    },
  });
}
// eslint-disable-next-line @typescript-eslint/no-unused-vars
type _RefTheme = ReturnType<typeof useTheme>;
