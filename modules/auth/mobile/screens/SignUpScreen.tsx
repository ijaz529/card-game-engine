import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useTheme, useGameConfig } from '@card-game/mobile';

interface SignUpScreenProps {
  /** Optional — pass undefined or set `auth.emailAuth: false` to hide email signup. */
  onSignUp?: (email: string, username: string, password: string) => Promise<void>;
  /** Optional — pass undefined or set `auth.appleAuth: false` to hide. iOS-only when shown. */
  onSignUpWithApple?: () => Promise<void>;
  /** Optional — pass undefined or set `auth.googleAuth: false` to hide. */
  onSignUpWithGoogle?: () => Promise<void>;
  onNavigateToSignIn: () => void;
}

/**
 * Multi-path sign-up screen — email + Apple + Google.
 *
 * Each path is gated by both a config flag (`config.auth.*Auth`) AND the
 * presence of its callback prop. Apple is additionally gated by Platform.OS.
 * No guest path here — guest sign-in is on SignInScreen only.
 */
export function SignUpScreen({
  onSignUp,
  onSignUpWithApple,
  onSignUpWithGoogle,
  onNavigateToSignIn,
}: SignUpScreenProps) {
  const theme = useTheme();
  const config = useGameConfig();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);
  const [appleLoading, setAppleLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const anyLoading = emailLoading || appleLoading || googleLoading;
  const showEmail = config.auth.emailAuth && onSignUp;
  const showApple = config.auth.appleAuth && onSignUpWithApple && Platform.OS === 'ios';
  const showGoogle = config.auth.googleAuth && onSignUpWithGoogle;
  const showDivider = showEmail && (showApple || showGoogle);

  const wrap =
    (loading: (b: boolean) => void, fn: () => Promise<void>, label: string) => async () => {
      loading(true);
      try {
        await fn();
      } catch (err: unknown) {
        if ((err as { code?: string })?.code === '1001') return; // Apple user cancel
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          `${label} failed. Please try again.`;
        Alert.alert('Sign up failed', msg);
      } finally {
        loading(false);
      }
    };

  const handleEmail = async () => {
    if (!onSignUp) return;
    if (!email.trim() || !username.trim() || !password.trim()) {
      Alert.alert('Missing fields', 'Please fill in email, username and password.');
      return;
    }
    if (password.length < 8) {
      Alert.alert('Weak password', 'Password must be at least 8 characters.');
      return;
    }
    if (username.length < 3 || username.length > 20) {
      Alert.alert('Invalid username', 'Username must be 3-20 characters.');
      return;
    }
    if (username.toLowerCase() === password.toLowerCase()) {
      Alert.alert('Insecure', 'Username cannot be the same as your password.');
      return;
    }
    await wrap(setEmailLoading, () => onSignUp(email.trim().toLowerCase(), username.trim(), password), 'Sign up')();
  };

  const styles = createStyles(theme);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{config.game.name}</Text>
        <Text style={styles.subtitle}>CREATE ACCOUNT</Text>

        {showEmail && (
          <View style={styles.form}>
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor={theme.colors.textSecondary}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              editable={!anyLoading}
            />
            <TextInput
              style={styles.input}
              placeholder="Username"
              placeholderTextColor={theme.colors.textSecondary}
              value={username}
              onChangeText={(t) => setUsername(t.replace(/[^a-zA-Z0-9_]/g, ''))}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={20}
              editable={!anyLoading}
            />
            <TextInput
              style={styles.input}
              placeholder="Password (min 8 characters)"
              placeholderTextColor={theme.colors.textSecondary}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="new-password"
              editable={!anyLoading}
            />
            <TouchableOpacity
              style={[styles.button, styles.primaryButton, anyLoading && styles.disabled]}
              onPress={handleEmail}
              disabled={anyLoading}>
              {emailLoading ? (
                <ActivityIndicator color={theme.colors.textInverse} />
              ) : (
                <Text style={styles.primaryButtonText}>SIGN UP</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {showDivider && (
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR</Text>
            <View style={styles.dividerLine} />
          </View>
        )}

        {showApple && (
          <TouchableOpacity
            style={[styles.button, styles.appleButton, anyLoading && styles.disabled]}
            onPress={wrap(setAppleLoading, onSignUpWithApple!, 'Apple sign up')}
            disabled={anyLoading}>
            {appleLoading ? (
              <ActivityIndicator color="#000000" />
            ) : (
              <Text style={styles.appleButtonText}>SIGN UP WITH APPLE</Text>
            )}
          </TouchableOpacity>
        )}

        {showGoogle && (
          <TouchableOpacity
            style={[styles.button, styles.googleButton, anyLoading && styles.disabled]}
            onPress={wrap(setGoogleLoading, onSignUpWithGoogle!, 'Google sign up')}
            disabled={anyLoading}>
            {googleLoading ? (
              <ActivityIndicator color={theme.colors.text} />
            ) : (
              <Text style={styles.googleButtonText}>SIGN UP WITH GOOGLE</Text>
            )}
          </TouchableOpacity>
        )}

        <TouchableOpacity onPress={onNavigateToSignIn} disabled={anyLoading}>
          <Text style={styles.signInText}>
            Already have an account? <Text style={styles.signInBold}>Sign In</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.background },
    scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: theme.spacing.xl, paddingVertical: theme.spacing.xxl },
    title: {
      fontSize: theme.fontSize.xxxl,
      fontWeight: '900',
      color: theme.colors.primary,
      textAlign: 'center',
      letterSpacing: 2,
      fontFamily: theme.fonts.heading,
    },
    subtitle: {
      fontSize: theme.fontSize.sm,
      color: theme.colors.accent ?? theme.colors.textSecondary,
      fontWeight: '800',
      letterSpacing: 4,
      textAlign: 'center',
      marginTop: theme.spacing.md,
      marginBottom: theme.spacing.xxl,
    },
    form: { gap: theme.spacing.sm },
    input: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.md,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      fontSize: theme.fontSize.md,
      color: theme.colors.text,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    button: {
      borderRadius: theme.borderRadius.md,
      paddingVertical: theme.spacing.md,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 52,
      marginBottom: theme.spacing.sm,
    },
    primaryButton: { backgroundColor: theme.colors.primary, marginTop: theme.spacing.xs },
    primaryButtonText: {
      color: theme.colors.textInverse,
      fontSize: theme.fontSize.md,
      fontWeight: '900',
      letterSpacing: 1,
    },
    divider: { flexDirection: 'row', alignItems: 'center', marginVertical: theme.spacing.lg },
    dividerLine: { flex: 1, height: 1, backgroundColor: theme.colors.border },
    dividerText: {
      color: theme.colors.textSecondary,
      fontSize: theme.fontSize.sm,
      fontWeight: '700',
      marginHorizontal: theme.spacing.md,
      letterSpacing: 2,
    },
    appleButton: { backgroundColor: '#FFFFFF' },
    appleButtonText: { color: '#000000', fontSize: theme.fontSize.md, fontWeight: '900', letterSpacing: 1 },
    googleButton: { borderWidth: 1, borderColor: theme.colors.text },
    googleButtonText: { color: theme.colors.text, fontSize: theme.fontSize.md, fontWeight: '900', letterSpacing: 1 },
    disabled: { opacity: 0.5 },
    signInText: { color: theme.colors.textSecondary, textAlign: 'center', fontSize: theme.fontSize.md, marginTop: theme.spacing.lg },
    signInBold: { color: theme.colors.primary, fontWeight: '700' },
  });
}
