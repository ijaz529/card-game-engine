import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

/**
 * A library of pre-built slide layouts for use inside a HowToPlayModal. Games
 * compose these to assemble their tutorial without rebuilding the chrome
 * styling each time. They're intentionally minimal — for game-specific demos
 * (animated round walkthroughs, etc.) drop in your own ReactNode instead.
 *
 * Usage:
 *   <HowToPlayModal slides={[
 *     <HowToPlaySlide.Welcome title="WELCOME TO" highlight="MY GAME" subtitle="..." />,
 *     <HowToPlaySlide.Bullets title="HOW TO WIN" items={["Higher stat wins", "Tie = clash"]} />,
 *     <HowToPlaySlide.Modes title="GAME MODES" modes={[{icon:"🤖", name:"CPU", desc:"..."}]} />,
 *   ]} ... />
 */

interface WelcomeProps {
  /** First line of the title — usually "WELCOME TO" or similar lead-in. */
  title: string;
  /** Second, larger line — the brand. Rendered in the theme's primary color. */
  highlight: string;
  /** Body copy below the title. */
  subtitle: string;
}

function Welcome({ title, highlight, subtitle }: WelcomeProps) {
  const theme = useTheme();
  const styles = sharedStyles(theme);
  return (
    <View style={styles.page}>
      <Text style={styles.heroLead}>{title}</Text>
      <Text style={styles.heroBrand}>{highlight}</Text>
      <Text style={styles.heroSub}>{subtitle}</Text>
    </View>
  );
}

interface BulletsProps {
  title: string;
  items: string[];
  /** Optional sub-headline shown above the bullets. */
  subtitle?: string;
  /** Optional tip/note callout shown below the bullets. */
  tip?: string;
}

function Bullets({ title, items, subtitle, tip }: BulletsProps) {
  const theme = useTheme();
  const styles = sharedStyles(theme);
  return (
    <ScrollView contentContainerStyle={styles.scrollPage}>
      <Text style={styles.pageTitle}>{title}</Text>
      {subtitle ? <Text style={styles.pageSub}>{subtitle}</Text> : null}
      <View style={styles.bulletList}>
        {items.map((item, i) => (
          <Text key={i} style={styles.bullet}>• {item}</Text>
        ))}
      </View>
      {tip ? (
        <View style={styles.tipBox}>
          <Text style={styles.tipText}>{tip}</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

interface Mode {
  icon: string;
  name: string;
  desc: string;
}

interface ModesProps {
  title: string;
  modes: Mode[];
  /** Optional row of small badges shown below the modes list (e.g. match formats). */
  badges?: string[];
  badgesLabel?: string;
}

function Modes({ title, modes, badges, badgesLabel }: ModesProps) {
  const theme = useTheme();
  const styles = sharedStyles(theme);
  return (
    <ScrollView contentContainerStyle={styles.scrollPage}>
      <Text style={styles.pageTitle}>{title}</Text>
      <View style={styles.modeList}>
        {modes.map((m) => (
          <View key={m.name} style={styles.modeRow}>
            <Text style={styles.modeIcon}>{m.icon}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.modeName}>{m.name}</Text>
              <Text style={styles.modeDesc}>{m.desc}</Text>
            </View>
          </View>
        ))}
      </View>
      {badges && badges.length > 0 ? (
        <>
          {badgesLabel ? <Text style={styles.badgesLabel}>{badgesLabel}</Text> : null}
          <View style={styles.badgeRow}>
            {badges.map((b) => (
              <View key={b} style={styles.badge}>
                <Text style={styles.badgeText}>{b}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

export const HowToPlaySlide = { Welcome, Bullets, Modes };

function sharedStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    page: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: theme.spacing.xxl,
    },
    scrollPage: {
      paddingTop: 90,
      paddingBottom: 160,
      paddingHorizontal: theme.spacing.lg,
      alignItems: 'center',
    },
    heroLead: {
      fontSize: 36,
      fontWeight: '900',
      color: theme.colors.text,
      letterSpacing: 3,
      textAlign: 'center',
    },
    heroBrand: {
      fontSize: 44,
      fontWeight: '900',
      color: theme.colors.primary,
      letterSpacing: 3,
      textAlign: 'center',
      marginTop: -4,
    },
    heroSub: {
      fontSize: theme.fontSize.md,
      color: theme.colors.textSecondary,
      marginTop: theme.spacing.xl,
      textAlign: 'center',
      lineHeight: 22,
    },
    pageTitle: {
      fontSize: theme.fontSize.xxl,
      fontWeight: '900',
      color: theme.colors.text,
      letterSpacing: 3,
      marginBottom: theme.spacing.md,
      textAlign: 'center',
    },
    pageSub: {
      fontSize: theme.fontSize.md,
      color: theme.colors.textSecondary,
      textAlign: 'center',
      lineHeight: 22,
      marginBottom: theme.spacing.lg,
      paddingHorizontal: theme.spacing.md,
    },
    bulletList: { width: '100%', gap: theme.spacing.sm },
    bullet: {
      fontSize: theme.fontSize.md,
      color: theme.colors.textSecondary,
      lineHeight: 24,
    },
    tipBox: {
      width: '100%',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border,
      padding: theme.spacing.md,
      marginTop: theme.spacing.lg,
    },
    tipText: {
      fontSize: theme.fontSize.sm,
      color: theme.colors.textSecondary,
      lineHeight: 20,
    },
    modeList: { width: '100%', gap: theme.spacing.sm, marginTop: theme.spacing.md },
    modeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.lg,
      padding: theme.spacing.md,
    },
    modeIcon: { fontSize: 28, marginRight: theme.spacing.lg },
    modeName: { fontSize: theme.fontSize.md, fontWeight: '900', color: theme.colors.text, letterSpacing: 1 },
    modeDesc: { fontSize: theme.fontSize.sm, color: theme.colors.textSecondary, marginTop: 2, lineHeight: 18 },
    badgesLabel: {
      fontSize: theme.fontSize.sm,
      fontWeight: '900',
      color: theme.colors.textSecondary,
      letterSpacing: 2,
      marginTop: theme.spacing.xl,
      marginBottom: theme.spacing.sm,
    },
    badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, justifyContent: 'center' },
    badge: {
      borderWidth: 1,
      borderColor: theme.colors.primary,
      borderRadius: theme.borderRadius.round,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
    },
    badgeText: { fontSize: theme.fontSize.sm, fontWeight: '800', color: theme.colors.primary, letterSpacing: 1 },
  });
}
