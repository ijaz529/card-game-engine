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

interface SignInScreenProps {
  /** Optional — pass undefined or set `auth.emailAuth: false` to hide email login. */
  onSignIn?: (email: string, password: string) => Promise<void>;
  /** Optional — pass undefined or set `auth.appleAuth: false` to hide. iOS-only when shown. */
  onSignInWithApple?: () => Promise<void>;
  /** Optional — pass undefined or set `auth.googleAuth: false` to hide. */
  onSignInWithGoogle?: () => Promise<void>;
  /** Optional — pass undefined or set `auth.guestAuth: false` to hide. */
  onGuestSignIn?: () => Promise<void>;
  onNavigateToSignUp: () => void;
}

/**
 * Multi-path sign-in screen — email + Apple + Google + Guest.
 *
 * Each path is gated by both a config flag (`config.auth.*Auth`) AND the
 * presence of its callback prop. Apple is additionally gated by Platform.OS
 * since Sign in with Apple isn't a thing on Android.
 *
 * Visual layout: title, email/password block, "OR" divider, then full-width
 * stacked social buttons. Matches the proven Wrestling Cards / Cricket Clash
 * layout that's been through App Store review.
 */
export function SignInScreen({
  onSignIn,
  onSignInWithApple,
  onSignInWithGoogle,
  onGuestSignIn,
  onNavigateToSignUp,
}: SignInScreenProps) {
  const theme = useTheme();
  const config = useGameConfig();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);
  const [appleLoading, setAppleLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);

  const anyLoading = emailLoading || appleLoading || googleLoading || guestLoading;
  const showEmail = config.auth.emailAuth && onSignIn;
  const showApple = config.auth.appleAuth && onSignInWithApple && Platform.OS === 'ios';
  const showGoogle = config.auth.googleAuth && onSignInWithGoogle;
  const showGuest = config.auth.guestAuth && onGuestSignIn;
  const showDivider = showEmail && (showApple || showGoogle || showGuest);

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
        Alert.alert('Sign in failed', msg);
      } finally {
        loading(false);
      }
    };

  const handleEmail = async () => {
    if (!onSignIn) return;
    if (!email.trim() || !password.trim()) {
      Alert.alert('Missing fields', 'Please enter your email and password.');
      return;
    }
    await wrap(setEmailLoading, () => onSignIn(email.trim(), password), 'Sign in')();
  };

  const styles = createStyles(theme);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{config.game.name}</Text>
        <Text style={styles.subtitle}>CHOOSE HOW TO PLAY</Text>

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
              placeholder="Password"
              placeholderTextColor={theme.colors.textSecondary}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
              editable={!anyLoading}
            />
            <TouchableOpacity
              style={[styles.button, styles.primaryButton, anyLoading && styles.disabled]}
              onPress={handleEmail}
              disabled={anyLoading}>
              {emailLoading ? (
                <ActivityIndicator color={theme.colors.textInverse} />
              ) : (
                <Text style={styles.primaryButtonText}>SIGN IN</Text>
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
            onPress={wrap(setAppleLoading, onSignInWithApple!, 'Apple sign in')}
            disabled={anyLoading}>
            {appleLoading ? (
              <ActivityIndicator color="#000000" />
            ) : (
              <Text style={styles.appleButtonText}>SIGN IN WITH APPLE</Text>
            )}
          </TouchableOpacity>
        )}

        {showGoogle && (
          <TouchableOpacity
            style={[styles.button, styles.googleButton, anyLoading && styles.disabled]}
            onPress={wrap(setGoogleLoading, onSignInWithGoogle!, 'Google sign in')}
            disabled={anyLoading}>
            {googleLoading ? (
              <ActivityIndicator color={theme.colors.text} />
            ) : (
              <Text style={styles.googleButtonText}>SIGN IN WITH GOOGLE</Text>
            )}
          </TouchableOpacity>
        )}

        {showGuest && (
          <TouchableOpacity
            style={[styles.button, styles.guestButton, anyLoading && styles.disabled]}
            onPress={wrap(setGuestLoading, onGuestSignIn!, 'Guest sign in')}
            disabled={anyLoading}>
            {guestLoading ? (
              <ActivityIndicator color={theme.colors.accent} />
            ) : (
              <Text style={styles.guestButtonText}>PLAY AS GUEST</Text>
            )}
          </TouchableOpacity>
        )}

        <TouchableOpacity onPress={onNavigateToSignUp} disabled={anyLoading}>
          <Text style={styles.signUpText}>
            Don't have an account? <Text style={styles.signUpBold}>Sign Up</Text>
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
    guestButton: { borderWidth: 1, borderColor: theme.colors.accent ?? theme.colors.primary },
    guestButtonText: {
      color: theme.colors.accent ?? theme.colors.primary,
      fontSize: theme.fontSize.md,
      fontWeight: '900',
      letterSpacing: 1,
    },
    disabled: { opacity: 0.5 },
    signUpText: { color: theme.colors.textSecondary, textAlign: 'center', fontSize: theme.fontSize.md, marginTop: theme.spacing.lg },
    signUpBold: { color: theme.colors.primary, fontWeight: '700' },
  });
}
