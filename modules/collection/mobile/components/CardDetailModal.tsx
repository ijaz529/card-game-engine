import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import { Card } from '@card-game/core';
import { useTheme, useGameConfig, GameCard } from '@card-game/mobile';

interface CardDetailModalProps {
  card: Card | null;
  visible: boolean;
  onClose: () => void;
}

export function CardDetailModal({ card, visible, onClose }: CardDetailModalProps) {
  const theme = useTheme();
  const config = useGameConfig();

  if (!card) return null;

  const metadataFields = config.cards.metadataFields;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={[styles.closeText, { color: theme.colors.text }]}>Close</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* Card in large size */}
          <View style={styles.cardWrapper}>
            <GameCard card={card} size="large" showStats />
          </View>

          {/* Metadata Section */}
          {metadataFields.length > 0 && (
            <View style={[styles.metadataSection, { backgroundColor: theme.colors.surface }]}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                Details
              </Text>
              {metadataFields.map((field) => {
                const value = card.metadata[field.key];
                if (value === undefined || value === null) return null;

                return (
                  <View key={field.key} style={styles.metadataRow}>
                    <Text style={[styles.metadataLabel, { color: theme.colors.textSecondary }]}>
                      {field.icon ? `${field.icon} ` : ''}{field.label}
                    </Text>
                    <Text style={[styles.metadataValue, { color: theme.colors.text }]}>
                      {String(value)}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* Star Rating */}
          <View style={[styles.metadataSection, { backgroundColor: theme.colors.surface }]}>
            <View style={styles.metadataRow}>
              <Text style={[styles.metadataLabel, { color: theme.colors.textSecondary }]}>
                Star Rating
              </Text>
              <Text style={[styles.metadataValue, { color: '#FFD700' }]}>
                {'★'.repeat(Math.round(card.starRating))}
                {'☆'.repeat(Math.max(0, config.cards.starRating.max - Math.round(card.starRating)))}
              </Text>
            </View>
            {card.category && (
              <View style={styles.metadataRow}>
                <Text style={[styles.metadataLabel, { color: theme.colors.textSecondary }]}>
                  Category
                </Text>
                <Text style={[styles.metadataValue, { color: theme.colors.accent }]}>
                  {config.cards.categories?.find((c) => c.key === card.category)?.label ?? card.category}
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  closeButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  closeText: {
    fontSize: 16,
    fontWeight: '600',
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  cardWrapper: {
    marginVertical: 24,
  },
  metadataSection: {
    width: '100%',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  metadataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  metadataLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  metadataValue: {
    fontSize: 14,
    fontWeight: '600',
  },
});
