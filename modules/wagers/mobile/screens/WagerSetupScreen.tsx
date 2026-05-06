import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
} from 'react-native';
import { WagerType } from '@card-game/core';
import { useTheme, useGameConfig, getApi, CoinBalance } from '@card-game/mobile';

interface WagerSetupScreenProps {
  matchId: string;
  /** Available cards for card wager (owned, unlocked cards) */
  availableCards?: { id: string; name: string; starRating: number; imageUrl: string }[];
  onConfirm: (wager: { type: WagerType; coinAmount?: number; cardId?: string }) => void;
  onSkip: () => void;
}

export function WagerSetupScreen({
  matchId,
  availableCards = [],
  onConfirm,
  onSkip,
}: WagerSetupScreenProps) {
  const theme = useTheme();
  const config = useGameConfig();
  const wagerConfig = config.wagers;

  const [wagerType, setWagerType] = useState<WagerType>(
    wagerConfig?.coinWagers ? 'coins' : 'card',
  );
  const [selectedAmount, setSelectedAmount] = useState<number | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const coinTiers = wagerConfig?.coinTiers ?? [100, 250, 500, 1000];
  const coinEnabled = wagerConfig?.coinWagers ?? false;
  const cardEnabled = wagerConfig?.cardWagers ?? false;

  const handleConfirm = useCallback(async () => {
    if (wagerType === 'coins' && !selectedAmount) {
      Alert.alert('Select Amount', 'Choose a coin wager amount.');
      return;
    }
    if (wagerType === 'card' && !selectedCardId) {
      Alert.alert('Select Card', 'Choose a card to wager.');
      return;
    }

    setSubmitting(true);
    try {
      const api = getApi();

      if (wagerType === 'coins') {
        await api.post('/wagers/coin', { matchId, amount: selectedAmount });
      } else {
        await api.post('/wagers/card', { matchId, cardId: selectedCardId });
      }

      onConfirm({
        type: wagerType,
        coinAmount: wagerType === 'coins' ? selectedAmount! : undefined,
        cardId: wagerType === 'card' ? selectedCardId! : undefined,
      });
    } catch (error: any) {
      Alert.alert(
        'Wager Failed',
        error.response?.data?.message || 'Could not create wager.',
      );
    } finally {
      setSubmitting(false);
    }
  }, [wagerType, selectedAmount, selectedCardId, matchId, onConfirm]);

  const renderCoinTier = ({ item }: { item: number }) => {
    const isSelected = selectedAmount === item;
    return (
      <TouchableOpacity
        style={[
          styles.tierButton,
          {
            backgroundColor: isSelected ? theme.colors.primary : theme.colors.surface,
            borderColor: isSelected ? theme.colors.primary : theme.colors.border,
          },
        ]}
        onPress={() => setSelectedAmount(item)}
      >
        <Text
          style={[
            styles.tierText,
            { color: isSelected ? theme.colors.textInverse : theme.colors.text },
          ]}
        >
          {config.economy?.currency.icon ?? ''} {item.toLocaleString()}
        </Text>
      </TouchableOpacity>
    );
  };

  const renderCardOption = ({
    item,
  }: {
    item: { id: string; name: string; starRating: number };
  }) => {
    const isSelected = selectedCardId === item.id;
    return (
      <TouchableOpacity
        style={[
          styles.cardOption,
          {
            backgroundColor: isSelected ? theme.colors.primary : theme.colors.surface,
            borderColor: isSelected ? theme.colors.primary : theme.colors.border,
          },
        ]}
        onPress={() => setSelectedCardId(item.id)}
      >
        <Text
          style={[
            styles.cardName,
            { color: isSelected ? theme.colors.textInverse : theme.colors.text },
          ]}
        >
          {item.name}
        </Text>
        <Text
          style={[
            styles.cardStars,
            { color: isSelected ? theme.colors.textInverse : theme.colors.textSecondary },
          ]}
        >
          {'*'.repeat(item.starRating)}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Text style={[styles.title, { color: theme.colors.text }]}>Set Up Wager</Text>
      <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
        Optional: add stakes to your match
      </Text>

      {/* Wager Type Toggle */}
      {coinEnabled && cardEnabled && (
        <View style={styles.toggleRow}>
          <TouchableOpacity
            style={[
              styles.toggleButton,
              {
                backgroundColor:
                  wagerType === 'coins' ? theme.colors.primary : theme.colors.surface,
                borderColor: theme.colors.primary,
              },
            ]}
            onPress={() => {
              setWagerType('coins');
              setSelectedCardId(null);
            }}
          >
            <Text
              style={[
                styles.toggleText,
                {
                  color:
                    wagerType === 'coins' ? theme.colors.textInverse : theme.colors.primary,
                },
              ]}
            >
              Coins
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.toggleButton,
              {
                backgroundColor:
                  wagerType === 'card' ? theme.colors.primary : theme.colors.surface,
                borderColor: theme.colors.primary,
              },
            ]}
            onPress={() => {
              setWagerType('card');
              setSelectedAmount(null);
            }}
          >
            <Text
              style={[
                styles.toggleText,
                {
                  color:
                    wagerType === 'card' ? theme.colors.textInverse : theme.colors.primary,
                },
              ]}
            >
              Card
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Coin Wager Selection */}
      {wagerType === 'coins' && coinEnabled && (
        <View style={styles.selectionContainer}>
          <CoinBalance />
          <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>
            Select Amount
          </Text>
          <FlatList
            data={coinTiers}
            renderItem={renderCoinTier}
            keyExtractor={(item) => String(item)}
            numColumns={2}
            columnWrapperStyle={styles.tierRow}
            scrollEnabled={false}
          />
          {selectedAmount !== null && (
            <View style={[styles.previewBox, { backgroundColor: theme.colors.surface }]}>
              <Text style={[styles.previewLabel, { color: theme.colors.textSecondary }]}>
                If you win
              </Text>
              <Text style={[styles.previewValue, { color: theme.colors.accent }]}>
                {config.economy?.currency.icon ?? ''}{' '}
                {(selectedAmount * (wagerConfig?.coinPayoutMultiplier ?? 2)).toLocaleString()}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Card Wager Selection */}
      {wagerType === 'card' && cardEnabled && (
        <View style={styles.selectionContainer}>
          <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>
            Select Card to Wager
          </Text>
          {wagerConfig?.cardStarTolerance !== undefined && (
            <Text style={[styles.hint, { color: theme.colors.textSecondary }]}>
              Cards must be within {wagerConfig.cardStarTolerance} star rating of opponent's card
            </Text>
          )}
          <FlatList
            data={availableCards}
            renderItem={renderCardOption}
            keyExtractor={(item) => item.id}
            style={styles.cardList}
            ListEmptyComponent={
              <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
                No eligible cards available
              </Text>
            }
          />
        </View>
      )}

      {/* Actions */}
      <View style={styles.actions}>
        <TouchableOpacity
          style={[
            styles.confirmButton,
            {
              backgroundColor: theme.colors.primary,
              opacity: submitting ? 0.6 : 1,
            },
          ]}
          onPress={handleConfirm}
          disabled={submitting}
        >
          <Text style={[styles.confirmText, { color: theme.colors.textInverse }]}>
            {submitting ? 'Submitting...' : 'Confirm Wager'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.skipButton} onPress={onSkip}>
          <Text style={[styles.skipText, { color: theme.colors.textSecondary }]}>
            Skip — Play Without Wager
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
  },
  toggleText: {
    fontSize: 16,
    fontWeight: '700',
  },
  selectionContainer: {
    flex: 1,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 12,
    marginTop: 8,
  },
  tierRow: {
    gap: 12,
    marginBottom: 12,
  },
  tierButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  tierText: {
    fontSize: 16,
    fontWeight: '700',
  },
  previewBox: {
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 16,
  },
  previewLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  previewValue: {
    fontSize: 22,
    fontWeight: '800',
  },
  hint: {
    fontSize: 12,
    marginBottom: 8,
  },
  cardList: {
    maxHeight: 300,
  },
  cardOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    marginBottom: 8,
  },
  cardName: {
    fontSize: 15,
    fontWeight: '600',
  },
  cardStars: {
    fontSize: 14,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 24,
  },
  actions: {
    paddingTop: 16,
    gap: 12,
  },
  confirmButton: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  confirmText: {
    fontSize: 16,
    fontWeight: '700',
  },
  skipButton: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  skipText: {
    fontSize: 14,
    fontWeight: '500',
  },
});
