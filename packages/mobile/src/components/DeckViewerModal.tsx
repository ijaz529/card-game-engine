import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
} from 'react-native';
import type { Card, StatDefinition } from '@card-game/core';
import { useTheme } from '../theme/ThemeProvider';

interface Props {
  visible: boolean;
  /** Ordered deck — index 0 is the next card to be played. */
  deck: Card[];
  /** Stats to display in each card row. Pass at most 4 for compact display. */
  stats?: StatDefinition[];
  onClose: () => void;
}

/**
 * Slide-up modal that lists every card remaining in the player's deck, with
 * the top of the deck marked as NEXT. Stats are read from each card via
 * `card.stats[stat.key]` and rendered using the optional `stat.unit`. Theme
 * tokens drive all colors so this works for any game built on the framework.
 */
export function DeckViewerModal({ visible, deck, stats, onClose }: Props) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const visibleStats = (stats ?? []).slice(0, 4);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>YOUR DECK</Text>
              <Text style={styles.subtitle}>{deck.length} cards remaining</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>CLOSE</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator>
            {deck.length === 0 ? (
              <Text style={styles.empty}>No cards remaining.</Text>
            ) : (
              deck.map((card, i) => (
                <CardRow
                  key={card.cardId ?? i}
                  card={card}
                  position={i}
                  stats={visibleStats}
                  styles={styles}
                />
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function CardRow({
  card,
  position,
  stats,
  styles,
}: {
  card: Card;
  position: number;
  stats: StatDefinition[];
  styles: ReturnType<typeof createStyles>;
}) {
  const isNext = position === 0;
  return (
    <View style={[styles.row, isNext && styles.rowNext]}>
      <View style={styles.posBadge}>
        <Text style={[styles.posText, isNext && styles.posTextNext]}>
          {isNext ? 'NEXT' : `#${position + 1}`}
        </Text>
      </View>
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {card.name ?? card.title ?? card.cardId}
        </Text>
        {card.subtitle ? (
          <Text style={styles.sub} numberOfLines={1}>{card.subtitle}</Text>
        ) : null}
        {stats.length > 0 ? (
          <View style={styles.statsRow}>
            {stats.map((stat) => {
              const value = card.stats?.[stat.key];
              return (
                <View key={stat.key} style={styles.statCell}>
                  <Text style={styles.statLabel}>{stat.label.toUpperCase()}</Text>
                  <Text style={styles.statValue}>
                    {value ?? '-'}
                    {stat.unit ?? ''}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function createStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)' },
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
      paddingTop: 60,
      paddingBottom: 40,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: theme.spacing.xl,
      paddingBottom: theme.spacing.lg,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
    },
    title: {
      color: theme.colors.text,
      fontSize: theme.fontSize.xl,
      fontWeight: '900',
      letterSpacing: 2,
    },
    subtitle: {
      color: theme.colors.textSecondary,
      fontSize: theme.fontSize.sm,
      fontWeight: '600',
      marginTop: 2,
    },
    closeBtn: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.borderRadius.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    closeText: {
      color: theme.colors.textSecondary,
      fontSize: theme.fontSize.sm,
      fontWeight: '700',
    },
    scroll: { flex: 1 },
    scrollContent: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.lg,
      paddingBottom: theme.spacing.xxl,
    },
    empty: {
      color: theme.colors.textSecondary,
      fontSize: theme.fontSize.md,
      fontStyle: 'italic',
      textAlign: 'center',
      marginTop: theme.spacing.xxl,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.md,
      marginBottom: theme.spacing.sm,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    rowNext: {
      borderColor: theme.colors.primary,
    },
    posBadge: {
      width: 44,
      alignItems: 'center',
      justifyContent: 'center',
      paddingTop: theme.spacing.xs,
    },
    posText: {
      color: theme.colors.textSecondary,
      fontSize: theme.fontSize.xs,
      fontWeight: '900',
      letterSpacing: 0.5,
    },
    posTextNext: {
      color: theme.colors.primary,
    },
    info: { flex: 1 },
    name: {
      color: theme.colors.text,
      fontSize: theme.fontSize.md,
      fontWeight: '800',
    },
    sub: {
      color: theme.colors.textSecondary,
      fontSize: theme.fontSize.xs,
      fontWeight: '600',
      marginTop: 2,
    },
    statsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.md,
      marginTop: theme.spacing.sm,
    },
    statCell: {},
    statLabel: {
      color: theme.colors.textSecondary,
      fontSize: 9,
      fontWeight: '700',
      letterSpacing: 0.5,
    },
    statValue: {
      color: theme.colors.text,
      fontSize: theme.fontSize.sm,
      fontWeight: '900',
    },
  });
}
