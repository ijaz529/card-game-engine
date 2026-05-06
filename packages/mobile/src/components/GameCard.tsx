import React from 'react';
import { View, Text, Image, StyleSheet, Dimensions } from 'react-native';
import { Card, StatDefinition } from '@card-game/core';
import { useTheme, AppTheme } from '../theme/ThemeProvider';
import { useGameConfig } from '../providers/GameConfigProvider';

interface GameCardProps {
  card: Card;
  /** Whether to show all stats (expanded view) */
  showStats?: boolean;
  /** Currently highlighted stat key */
  highlightedStat?: string;
  /** Size variant */
  size?: 'small' | 'medium' | 'large';
  /** Whether the card is face down */
  faceDown?: boolean;
}

export function GameCard({
  card,
  showStats = true,
  highlightedStat,
  size = 'medium',
  faceDown = false,
}: GameCardProps) {
  const theme = useTheme();
  const config = useGameConfig();
  const styles = createStyles(theme, size);

  if (faceDown) {
    return (
      <View style={[styles.container, styles.faceDown]}>
        <Text style={styles.faceDownText}>{config.game.name}</Text>
      </View>
    );
  }

  const callableStats = config.cards.stats.filter((s) => s.callable !== false);

  return (
    <View style={styles.container}>
      {/* Card Image */}
      <View style={styles.imageContainer}>
        <Image source={{ uri: card.imageUrl }} style={styles.image} resizeMode="cover" />
        {/* Star Rating */}
        <View style={styles.starBadge}>
          <Text style={styles.starText}>{'★'.repeat(Math.round(card.starRating))}</Text>
        </View>
      </View>

      {/* Card Name */}
      <View style={styles.nameContainer}>
        <Text style={styles.name} numberOfLines={1}>{card.name}</Text>
        {card.nickname && (
          <Text style={styles.nickname} numberOfLines={1}>{card.nickname}</Text>
        )}
        {card.category && (
          <Text style={styles.category}>{card.category}</Text>
        )}
      </View>

      {/* Stats */}
      {showStats && (
        <View style={styles.statsContainer}>
          {callableStats.map((statDef) => (
            <StatRow
              key={statDef.key}
              statDef={statDef}
              value={card.stats[statDef.key]}
              highlighted={statDef.key === highlightedStat}
              theme={theme}
            />
          ))}
        </View>
      )}
    </View>
  );
}

function StatRow({
  statDef,
  value,
  highlighted,
  theme,
}: {
  statDef: StatDefinition;
  value: any;
  highlighted: boolean;
  theme: AppTheme;
}) {
  return (
    <View
      style={[
        statRowStyles.row,
        highlighted && { backgroundColor: theme.colors.primary + '40' },
      ]}
    >
      <Text style={[statRowStyles.label, { color: theme.colors.textSecondary }]}>
        {statDef.label}
      </Text>
      <Text style={[statRowStyles.value, { color: theme.colors.text }]}>
        {value ?? '-'}{statDef.unit || ''}
      </Text>
    </View>
  );
}

const statRowStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  label: { fontSize: 11, fontWeight: '500' },
  value: { fontSize: 11, fontWeight: '700' },
});

const CARD_SIZES = {
  small: { width: 100, imageHeight: 80 },
  medium: { width: 160, imageHeight: 140 },
  large: { width: 240, imageHeight: 220 },
};

function createStyles(theme: AppTheme, size: 'small' | 'medium' | 'large') {
  const dimensions = CARD_SIZES[size];
  return StyleSheet.create({
    container: {
      width: dimensions.width,
      backgroundColor: theme.colors.cardBackground,
      borderRadius: theme.borderRadius.lg,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    faceDown: {
      height: dimensions.imageHeight + 60,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: theme.colors.primary,
    },
    faceDownText: {
      color: theme.colors.text,
      fontSize: theme.fontSize.sm,
      fontWeight: '700',
      opacity: 0.5,
    },
    imageContainer: { position: 'relative' },
    image: {
      width: dimensions.width,
      height: dimensions.imageHeight,
    },
    starBadge: {
      position: 'absolute',
      top: 4,
      right: 4,
      backgroundColor: 'rgba(0,0,0,0.6)',
      borderRadius: theme.borderRadius.sm,
      paddingHorizontal: 4,
      paddingVertical: 2,
    },
    starText: { color: '#FFD700', fontSize: 10 },
    nameContainer: {
      paddingHorizontal: 8,
      paddingVertical: 6,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
    },
    name: {
      color: theme.colors.text,
      fontSize: size === 'small' ? 10 : 13,
      fontWeight: '700',
    },
    nickname: {
      color: theme.colors.textSecondary,
      fontSize: size === 'small' ? 8 : 10,
    },
    category: {
      color: theme.colors.accent,
      fontSize: 9,
      fontWeight: '600',
      textTransform: 'uppercase',
      marginTop: 2,
    },
    statsContainer: { paddingVertical: 4 },
  });
}
