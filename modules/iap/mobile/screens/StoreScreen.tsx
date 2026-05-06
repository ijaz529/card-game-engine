import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { CoinBundle } from '@card-game/core';
import { useTheme, useGameConfig, getApi, CoinBalance } from '@card-game/mobile';

interface PurchaseTransaction {
  id: string;
  amount: number;
  description: string;
  createdAt: string;
}

interface StoreScreenProps {
  /** Callback to initiate native IAP purchase flow */
  onPurchase?: (productId: string) => Promise<string | null>;
  onBalanceUpdate?: (newBalance: number) => void;
}

export function StoreScreen({ onPurchase, onBalanceUpdate }: StoreScreenProps) {
  const theme = useTheme();
  const config = useGameConfig();

  const bundles = config.coinBundles ?? [];
  const currencyIcon = config.economy?.currency.icon ?? '';
  const currencyName = config.economy?.currency.plural ?? 'Coins';

  const [purchasing, setPurchasing] = useState<string | null>(null);
  const [history, setHistory] = useState<PurchaseTransaction[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const api = getApi();
      const response = await api.get('/purchase/history');
      setHistory(response.data.data);
    } catch (error) {
      console.warn('[StoreScreen] Failed to fetch purchase history:', error);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handlePurchase = useCallback(
    async (bundle: CoinBundle) => {
      setPurchasing(bundle.productId);
      try {
        // Step 1: Initiate native IAP (returns receipt data)
        let receiptData: string | null = null;
        if (onPurchase) {
          receiptData = await onPurchase(bundle.productId);
        }

        if (!receiptData) {
          // User cancelled or native IAP not available
          setPurchasing(null);
          return;
        }

        // Step 2: Verify receipt with server
        const api = getApi();
        const response = await api.post('/purchase/verify-receipt', {
          receiptData,
          productId: bundle.productId,
        });

        const { coins, balance } = response.data.data;
        onBalanceUpdate?.(balance);

        Alert.alert(
          'Purchase Complete',
          `${currencyIcon} ${coins.toLocaleString()} ${currencyName} added to your account!`,
        );

        fetchHistory();
      } catch (error: any) {
        Alert.alert(
          'Purchase Failed',
          error.response?.data?.message || 'Could not complete purchase.',
        );
      } finally {
        setPurchasing(null);
      }
    },
    [onPurchase, onBalanceUpdate, currencyIcon, currencyName, fetchHistory],
  );

  const renderBundle = ({ item }: { item: CoinBundle }) => {
    const isPurchasing = purchasing === item.productId;
    const bonusCoins = item.bonusPercent
      ? Math.floor(item.coins * (item.bonusPercent / 100))
      : 0;

    return (
      <TouchableOpacity
        style={[
          styles.bundleCard,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            opacity: isPurchasing ? 0.6 : 1,
          },
        ]}
        onPress={() => handlePurchase(item)}
        disabled={isPurchasing}
      >
        {/* Bundle Icon */}
        <Text style={styles.bundleIcon}>{item.icon}</Text>

        {/* Coins Amount */}
        <Text style={[styles.bundleCoins, { color: theme.colors.text }]}>
          {currencyIcon} {item.coins.toLocaleString()}
        </Text>

        {/* Bonus Badge */}
        {item.bonusPercent != null && item.bonusPercent > 0 && (
          <View style={[styles.bonusBadge, { backgroundColor: theme.colors.accent }]}>
            <Text style={styles.bonusText}>
              +{item.bonusPercent}% ({bonusCoins.toLocaleString()} bonus)
            </Text>
          </View>
        )}

        {/* Bundle Name */}
        <Text style={[styles.bundleName, { color: theme.colors.textSecondary }]}>
          {item.name}
        </Text>

        {/* Purchase Button */}
        <View
          style={[
            styles.purchaseButton,
            { backgroundColor: theme.colors.primary },
          ]}
        >
          {isPurchasing ? (
            <ActivityIndicator color={theme.colors.textInverse} size="small" />
          ) : (
            <Text style={[styles.purchaseButtonText, { color: theme.colors.textInverse }]}>
              Buy
            </Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const renderHistoryItem = ({ item }: { item: PurchaseTransaction }) => (
    <View style={[styles.historyRow, { borderBottomColor: theme.colors.border }]}>
      <Text style={[styles.historyDesc, { color: theme.colors.text }]}>
        {item.description}
      </Text>
      <Text style={[styles.historyDate, { color: theme.colors.textSecondary }]}>
        {new Date(item.createdAt).toLocaleDateString()}
      </Text>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Balance Header */}
      <View style={[styles.balanceHeader, { backgroundColor: theme.colors.surface }]}>
        <CoinBalance />
      </View>

      {/* Bundles Grid */}
      <FlatList
        data={bundles}
        renderItem={renderBundle}
        keyExtractor={(item) => item.productId}
        numColumns={2}
        columnWrapperStyle={styles.bundleRow}
        contentContainerStyle={styles.bundleList}
        ListHeaderComponent={
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            {currencyName} Bundles
          </Text>
        }
        ListFooterComponent={
          <View style={styles.historySection}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Purchase History
            </Text>
            {loadingHistory ? (
              <ActivityIndicator color={theme.colors.primary} style={styles.historyLoader} />
            ) : history.length === 0 ? (
              <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
                No purchases yet
              </Text>
            ) : (
              history.map((tx) => (
                <View
                  key={tx.id}
                  style={[styles.historyRow, { borderBottomColor: theme.colors.border }]}
                >
                  <Text style={[styles.historyDesc, { color: theme.colors.text }]}>
                    {tx.description}
                  </Text>
                  <Text style={[styles.historyDate, { color: theme.colors.textSecondary }]}>
                    {new Date(tx.createdAt).toLocaleDateString()}
                  </Text>
                </View>
              ))
            )}
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  balanceHeader: {
    padding: 16,
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  bundleList: {
    padding: 16,
  },
  bundleRow: {
    gap: 12,
    marginBottom: 12,
  },
  bundleCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
  },
  bundleIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  bundleCoins: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 4,
  },
  bonusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    marginBottom: 4,
  },
  bonusText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  bundleName: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 12,
  },
  purchaseButton: {
    width: '100%',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  purchaseButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  historySection: {
    marginTop: 24,
  },
  historyLoader: {
    paddingVertical: 16,
  },
  historyRow: {
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  historyDesc: {
    fontSize: 14,
    fontWeight: '500',
  },
  historyDate: {
    fontSize: 12,
    marginTop: 2,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 24,
  },
});
