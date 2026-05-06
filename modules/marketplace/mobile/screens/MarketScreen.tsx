import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import {
  useTheme,
  useGameConfig,
  CoinBalance,
  getApi,
  AppTheme,
} from '@card-game/mobile';
import { Card, Listing, CategoryDefinition } from '@card-game/core';

interface EnrichedListing extends Listing {
  card: Card | null;
}

interface MarketScreenProps {
  onBack?: () => void;
}

export function MarketScreen({ onBack }: MarketScreenProps) {
  const theme = useTheme();
  const config = useGameConfig();
  const styles = createStyles(theme);

  const [listings, setListings] = useState<EnrichedListing[]>([]);
  const [balance, setBalance] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [activeStars, setActiveStars] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [selectedListing, setSelectedListing] = useState<EnrichedListing | null>(null);

  const categories = config.cards.categories ?? [];
  const maxStars = config.cards.starRating.max;

  const loadListings = useCallback(
    async (pageNum: number = 1, append: boolean = false) => {
      try {
        const api = getApi();
        const params: Record<string, string | number> = {
          page: pageNum,
          limit: 20,
        };
        if (searchText) params.search = searchText;
        if (activeCategory) params.category = activeCategory;
        if (activeStars) params.stars = activeStars;

        const [listingsRes, balanceRes] = await Promise.all([
          api.get('/ut/market', { params }),
          api.get<{ balance: number }>('/ut/balance'),
        ]);

        const newListings = listingsRes.data.data ?? [];
        setListings((prev) =>
          append ? [...prev, ...newListings] : newListings,
        );
        setHasMore(listingsRes.data.pagination?.hasNext ?? false);
        setBalance(balanceRes.data.balance);
        setPage(pageNum);
      } catch {
        // Silent failure
      } finally {
        setIsLoading(false);
      }
    },
    [searchText, activeCategory, activeStars],
  );

  useEffect(() => {
    setIsLoading(true);
    loadListings(1);
  }, [loadListings]);

  const handleLoadMore = useCallback(() => {
    if (hasMore) {
      loadListings(page + 1, true);
    }
  }, [hasMore, page, loadListings]);

  const handleBid = useCallback(
    async (listing: EnrichedListing) => {
      const minBid =
        listing.currentBid > 0
          ? listing.currentBid + 1
          : listing.startBid;

      Alert.prompt(
        'Place Bid',
        `Minimum bid: ${minBid.toLocaleString()} coins`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Bid',
            onPress: async (value?: string) => {
              const amount = parseInt(value ?? '0', 10);
              if (amount < minBid) {
                Alert.alert('Error', `Bid must be at least ${minBid} coins`);
                return;
              }
              try {
                const api = getApi();
                await api.post(`/ut/market/${listing.id}/bid`, { amount });
                Alert.alert('Success', 'Bid placed!');
                loadListings(1);
              } catch (error: any) {
                Alert.alert(
                  'Error',
                  error?.response?.data?.message ?? 'Failed to place bid',
                );
              }
            },
          },
        ],
        'plain-text',
        String(minBid),
        'number-pad',
      );
    },
    [loadListings],
  );

  const handleBuyNow = useCallback(
    async (listing: EnrichedListing) => {
      if (!listing.buyNowPrice) return;

      Alert.alert(
        'Buy Now',
        `Purchase for ${listing.buyNowPrice.toLocaleString()} coins?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Buy',
            onPress: async () => {
              try {
                const api = getApi();
                await api.post(`/ut/market/${listing.id}/buy-now`);
                Alert.alert('Success', 'Card purchased!');
                loadListings(1);
              } catch (error: any) {
                Alert.alert(
                  'Error',
                  error?.response?.data?.message ?? 'Purchase failed',
                );
              }
            },
          },
        ],
      );
    },
    [loadListings],
  );

  const getTimeRemaining = (expiresAt?: Date): string => {
    if (!expiresAt) return '';
    const diff = new Date(expiresAt).getTime() - Date.now();
    if (diff <= 0) return 'Expired';
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  const renderListing = ({ item }: { item: EnrichedListing }) => {
    const card = item.card;
    const timeLeft = getTimeRemaining(item.expiresAt);
    const isSelected = selectedListing?.id === item.id;

    return (
      <TouchableOpacity
        style={[styles.listingCard, isSelected && styles.listingCardSelected]}
        onPress={() =>
          setSelectedListing(isSelected ? null : item)
        }
        activeOpacity={0.8}
      >
        {/* Card Thumbnail */}
        {card?.thumbnailUrl || card?.imageUrl ? (
          <Image
            source={{ uri: card.thumbnailUrl ?? card.imageUrl }}
            style={styles.thumbnail}
            resizeMode="cover"
          />
        ) : (
          <View style={[styles.thumbnail, styles.thumbnailPlaceholder]}>
            <Text style={styles.thumbnailText}>?</Text>
          </View>
        )}

        {/* Card Info */}
        <Text style={styles.cardName} numberOfLines={1}>
          {card?.name ?? 'Unknown Card'}
        </Text>
        {card && (
          <Text style={styles.cardStars}>
            {'*'.repeat(card.starRating)}
          </Text>
        )}

        {/* Price Info */}
        <View style={styles.priceRow}>
          <Text style={styles.priceLabel}>Bid:</Text>
          <Text style={styles.priceValue}>
            {(item.currentBid || item.startBid).toLocaleString()}
          </Text>
        </View>
        {item.buyNowPrice && (
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>BIN:</Text>
            <Text style={styles.buyNowPrice}>
              {item.buyNowPrice.toLocaleString()}
            </Text>
          </View>
        )}

        {/* Time */}
        <Text style={styles.timeLeft}>{timeLeft}</Text>

        {/* Action Buttons (shown when selected) */}
        {isSelected && (
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.bidButton}
              onPress={() => handleBid(item)}
            >
              <Text style={styles.bidButtonText}>Bid</Text>
            </TouchableOpacity>
            {item.buyNowPrice && (
              <TouchableOpacity
                style={styles.buyNowButton}
                onPress={() => handleBuyNow(item)}
              >
                <Text style={styles.buyNowButtonText}>Buy Now</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack}>
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>
        )}
        <Text style={styles.title}>Transfer Market</Text>
        <CoinBalance balance={balance} compact />
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search players..."
          placeholderTextColor={theme.colors.textSecondary}
          value={searchText}
          onChangeText={setSearchText}
          returnKeyType="search"
          onSubmitEditing={() => loadListings(1)}
        />
      </View>

      {/* Filter Chips */}
      <View style={styles.filters}>
        {/* Category filters */}
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={[
            { key: '', label: 'All', icon: '' } as CategoryDefinition,
            ...categories,
          ]}
          keyExtractor={(item) => item.key}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[
                styles.filterChip,
                (activeCategory === item.key ||
                  (!activeCategory && item.key === '')) &&
                  styles.filterChipActive,
              ]}
              onPress={() =>
                setActiveCategory(item.key === '' ? null : item.key)
              }
            >
              <Text
                style={[
                  styles.filterChipText,
                  (activeCategory === item.key ||
                    (!activeCategory && item.key === '')) &&
                    styles.filterChipTextActive,
                ]}
              >
                {item.icon ? `${item.icon} ` : ''}
                {item.label}
              </Text>
            </TouchableOpacity>
          )}
        />

        {/* Star rating filters */}
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={[0, ...Array.from({ length: maxStars }, (_, i) => i + 1)]}
          keyExtractor={(item) => String(item)}
          style={styles.starFilters}
          renderItem={({ item: stars }) => (
            <TouchableOpacity
              style={[
                styles.filterChip,
                (activeStars === stars ||
                  (!activeStars && stars === 0)) &&
                  styles.filterChipActive,
              ]}
              onPress={() => setActiveStars(stars === 0 ? null : stars)}
            >
              <Text
                style={[
                  styles.filterChipText,
                  (activeStars === stars ||
                    (!activeStars && stars === 0)) &&
                    styles.filterChipTextActive,
                ]}
              >
                {stars === 0 ? 'All Stars' : `${'*'.repeat(stars)}`}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* Listings Grid */}
      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={listings}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.listingRow}
          contentContainerStyle={styles.listingContent}
          renderItem={renderListing}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={
            <View style={styles.centered}>
              <Text style={styles.emptyText}>
                No listings found. Try different filters.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    centered: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingVertical: theme.spacing.xxl,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: theme.spacing.lg,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
    },
    backText: {
      fontSize: theme.fontSize.md,
      color: theme.colors.accent,
      fontWeight: '600',
    },
    title: {
      fontSize: theme.fontSize.xl,
      fontWeight: '700',
      color: theme.colors.text,
    },
    searchContainer: {
      padding: theme.spacing.md,
    },
    searchInput: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.md,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      color: theme.colors.text,
      fontSize: theme.fontSize.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    filters: {
      paddingHorizontal: theme.spacing.md,
      marginBottom: theme.spacing.sm,
    },
    starFilters: {
      marginTop: theme.spacing.xs,
    },
    filterChip: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.round,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      marginRight: theme.spacing.xs,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    filterChipActive: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    filterChipText: {
      fontSize: theme.fontSize.xs,
      color: theme.colors.textSecondary,
      fontWeight: '600',
    },
    filterChipTextActive: {
      color: theme.colors.textInverse,
    },
    listingContent: {
      padding: theme.spacing.md,
    },
    listingRow: {
      gap: theme.spacing.md,
      marginBottom: theme.spacing.md,
    },
    listingCard: {
      flex: 1,
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.lg,
      padding: theme.spacing.sm,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    listingCardSelected: {
      borderColor: theme.colors.primary,
      borderWidth: 2,
    },
    thumbnail: {
      width: '100%',
      height: 100,
      borderRadius: theme.borderRadius.md,
    },
    thumbnailPlaceholder: {
      backgroundColor: theme.colors.cardBackground,
      justifyContent: 'center',
      alignItems: 'center',
    },
    thumbnailText: {
      fontSize: theme.fontSize.xxl,
      color: theme.colors.textSecondary,
    },
    cardName: {
      fontSize: theme.fontSize.sm,
      fontWeight: '700',
      color: theme.colors.text,
      marginTop: theme.spacing.xs,
    },
    cardStars: {
      fontSize: theme.fontSize.xs,
      color: '#FFD700',
      marginTop: 2,
    },
    priceRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 2,
    },
    priceLabel: {
      fontSize: theme.fontSize.xs,
      color: theme.colors.textSecondary,
    },
    priceValue: {
      fontSize: theme.fontSize.xs,
      fontWeight: '700',
      color: theme.colors.text,
    },
    buyNowPrice: {
      fontSize: theme.fontSize.xs,
      fontWeight: '700',
      color: theme.colors.success,
    },
    timeLeft: {
      fontSize: 9,
      color: theme.colors.warning,
      textAlign: 'right',
      marginTop: 2,
    },
    actionRow: {
      flexDirection: 'row',
      gap: theme.spacing.xs,
      marginTop: theme.spacing.sm,
    },
    bidButton: {
      flex: 1,
      backgroundColor: theme.colors.secondary,
      borderRadius: theme.borderRadius.sm,
      paddingVertical: theme.spacing.xs,
      alignItems: 'center',
    },
    bidButtonText: {
      fontSize: theme.fontSize.xs,
      fontWeight: '700',
      color: theme.colors.textInverse,
    },
    buyNowButton: {
      flex: 1,
      backgroundColor: theme.colors.success,
      borderRadius: theme.borderRadius.sm,
      paddingVertical: theme.spacing.xs,
      alignItems: 'center',
    },
    buyNowButtonText: {
      fontSize: theme.fontSize.xs,
      fontWeight: '700',
      color: theme.colors.textInverse,
    },
    emptyText: {
      fontSize: theme.fontSize.md,
      color: theme.colors.textSecondary,
    },
  });
}
