import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { MatchType, FormatDefinition, CpuDifficulty } from '@card-game/core';
import { useTheme, useGameConfig } from '@card-game/mobile';

type OpponentType = Extract<MatchType, 'cpu' | 'online' | 'friend'>;

interface PlaySetupScreenProps {
  onStartMatch: (options: {
    opponentType: OpponentType;
    formatKey: string;
    deckSize: number;
    difficulty?: string;
  }) => void;
}

export function PlaySetupScreen({ onStartMatch }: PlaySetupScreenProps) {
  const theme = useTheme();
  const config = useGameConfig();

  const [opponentType, setOpponentType] = useState<OpponentType>('cpu');
  const [selectedFormat, setSelectedFormat] = useState<string>(
    config.match.formats[0]?.key || '1v1',
  );

  const deckConfig = config.match.deckSize;
  const defaultDeckSize =
    typeof deckConfig === 'number' ? deckConfig : deckConfig.default;
  const [deckSize, setDeckSize] = useState(defaultDeckSize);

  const [difficulty, setDifficulty] = useState<string>(
    config.match.cpuDifficulties[0]?.key || 'easy',
  );

  const isConfigurableDeck = typeof deckConfig === 'object';

  const opponentOptions: { key: OpponentType; label: string }[] = [
    { key: 'cpu', label: 'VS CPU' },
    { key: 'online', label: 'Online' },
    { key: 'friend', label: 'VS Friend' },
  ];

  const handleStart = () => {
    onStartMatch({
      opponentType,
      formatKey: selectedFormat,
      deckSize,
      difficulty: opponentType === 'cpu' ? difficulty : undefined,
    });
  };

  const styles = createStyles(theme);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      <Text style={styles.title}>Play</Text>

      {/* Opponent Type */}
      <Text style={styles.sectionLabel}>Opponent</Text>
      <View style={styles.optionRow}>
        {opponentOptions.map((opt) => (
          <TouchableOpacity
            key={opt.key}
            style={[
              styles.optionChip,
              opponentType === opt.key && styles.optionChipActive,
            ]}
            onPress={() => setOpponentType(opt.key)}
          >
            <Text
              style={[
                styles.optionChipText,
                opponentType === opt.key && styles.optionChipTextActive,
              ]}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Match Format */}
      <Text style={styles.sectionLabel}>Format</Text>
      <View style={styles.optionRow}>
        {config.match.formats.map((format: FormatDefinition) => (
          <TouchableOpacity
            key={format.key}
            style={[
              styles.optionChip,
              selectedFormat === format.key && styles.optionChipActive,
            ]}
            onPress={() => setSelectedFormat(format.key)}
          >
            <Text
              style={[
                styles.optionChipText,
                selectedFormat === format.key && styles.optionChipTextActive,
              ]}
            >
              {format.icon ? `${format.icon} ` : ''}
              {format.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Deck Size */}
      {isConfigurableDeck && (
        <>
          <View style={styles.deckSizeHeader}>
            <Text style={styles.sectionLabel}>Deck Size</Text>
            <Text style={styles.deckSizeValue}>{deckSize}</Text>
          </View>
          {(() => {
            const cfg = deckConfig as { min: number; max: number; step: number };
            return (
              <Slider
                style={styles.deckSizeSlider}
                minimumValue={cfg.min}
                maximumValue={cfg.max}
                step={cfg.step}
                value={deckSize}
                onValueChange={setDeckSize}
                minimumTrackTintColor={theme.colors.primary}
                maximumTrackTintColor={theme.colors.border}
                thumbTintColor={theme.colors.primary}
              />
            );
          })()}
        </>
      )}

      {/* CPU Difficulty */}
      {opponentType === 'cpu' && (
        <>
          <Text style={styles.sectionLabel}>Difficulty</Text>
          <View style={styles.optionRow}>
            {config.match.cpuDifficulties.map((diff: CpuDifficulty) => (
              <TouchableOpacity
                key={diff.key}
                style={[
                  styles.optionChip,
                  difficulty === diff.key && styles.optionChipActive,
                ]}
                onPress={() => setDifficulty(diff.key)}
              >
                <Text
                  style={[
                    styles.optionChipText,
                    difficulty === diff.key && styles.optionChipTextActive,
                  ]}
                >
                  {diff.icon ? `${diff.icon} ` : ''}
                  {diff.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      {/* Start Button */}
      <TouchableOpacity style={styles.startButton} onPress={handleStart}>
        <Text style={styles.startButtonText}>Start Match</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function createStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    content: {
      padding: theme.spacing.xl,
      paddingBottom: theme.spacing.xxl * 2,
    },
    title: {
      fontSize: theme.fontSize.xxxl,
      fontWeight: '900',
      color: theme.colors.text,
      marginBottom: theme.spacing.xl,
      fontFamily: theme.fonts.heading,
    },
    sectionLabel: {
      fontSize: theme.fontSize.md,
      fontWeight: '700',
      color: theme.colors.textSecondary,
      marginTop: theme.spacing.xl,
      marginBottom: theme.spacing.sm,
      textTransform: 'uppercase',
      letterSpacing: 1,
    },
    optionRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    optionChip: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      borderRadius: theme.borderRadius.lg,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    optionChipActive: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    optionChipText: {
      fontSize: theme.fontSize.md,
      fontWeight: '600',
      color: theme.colors.text,
    },
    optionChipTextActive: {
      color: theme.colors.textInverse,
    },
    deckSizeHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: theme.spacing.xl,
      marginBottom: theme.spacing.sm,
    },
    deckSizeValue: {
      color: theme.colors.primary,
      fontSize: theme.fontSize.xl,
      fontWeight: '900',
    },
    deckSizeSlider: {
      width: '100%',
      height: 40,
    },
    startButton: {
      backgroundColor: theme.colors.accent,
      borderRadius: theme.borderRadius.lg,
      paddingVertical: theme.spacing.lg,
      alignItems: 'center',
      marginTop: theme.spacing.xxl,
    },
    startButtonText: {
      color: theme.colors.textInverse,
      fontSize: theme.fontSize.xl,
      fontWeight: '800',
    },
  });
}
