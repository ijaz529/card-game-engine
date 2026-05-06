import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Card } from '@card-game/core';
import { useTheme, useGameConfig, GameCard, getApi } from '@card-game/mobile';
import { CardDetailModal } from '../components/CardDetailModal';

const COLUMNS = 3;
const PAGE_SIZE = 20;
const SCREEN_PADDING = 16;
const COLUMN_GAP = 8;

interface PaginationInfo {
  page: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export function CollectionScreen() {
  const theme = useTheme();
  const config = useGameConfig();

  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [pagination, setPagination] = useState<PaginationInfo | null>(null);
  const [search, setSearch] = useState('');
  const [activeFilters, setActiveFilters] = useState<Record<string, string>>({});
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const filterableFields = config.cards.metadataFields.filter((f) => f.filterable);
  const categories = config.cards.categories ?? [];

  const fetchCards = useCallback(
    async (page: number, append = false) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }

      try {
        const params: Record<string, string> = {
          page: String(page),
          limit: String(PAGE_SIZE),
        };

        if (search.trim()) {
          params.search = search.trim();
        }

        for (const [key, value] of Object.entries(activeFilters)) {
          if (value) params[key] = value;
        }

        const api = getApi();
        const response = await api.get('/cards', { params });
        const { data, pagination: pag } = response.data;

        setCards((prev) => (append ? [...prev, ...data] : data));
        setPagination(pag);
      } catch (error) {
        console.warn('[CollectionScreen] Failed to fetch cards:', error);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [search, activeFilters],
  );

  // Reset and fetch on filter/search change
  useEffect(() => {
    const timeout = setTimeout(() => {
      fetchCards(1);
    }, 300); // Debounce search input
    return () => clearTimeout(timeout);
  }, [fetchCards]);

  const handleLoadMore = useCallback(() => {
    if (!pagination?.hasNext || loadingMore) return;
    fetchCards(pagination.page + 1, true);
  }, [pagination, loadingMore, fetchCards]);

  const handleCardPress = useCallback((card: Card) => {
    setSelectedCard(card);
    setModalVisible(true);
  }, []);

  const toggleFilter = useCallback((key: string, value: string) => {
    setActiveFilters((prev) => ({
      ...prev,
      [key]: prev[key] === value ? '' : value,
    }));
  }, []);

  const screenWidth = Dimensions.get('window').width;
  const cardWidth = (screenWidth - SCREEN_PADDING * 2 - COLUMN_GAP * (COLUMNS - 1)) / COLUMNS;

  const renderCard = useCallback(
    ({ item }: { item: Card }) => (
      <TouchableOpacity
        style={[styles.cardCell, { width: cardWidth }]}
        onPress={() => handleCardPress(item)}
        activeOpacity={0.7}
      >
        <GameCard card={item} size="small" showStats={false} />
      </TouchableOpacity>
    ),
    [cardWidth, handleCardPress],
  );

  const renderFilterChips = () => (
    <View style={styles.filterContainer}>
      {/* Category chips */}
      {categories.length > 0 && (
        <View style={styles.chipRow}>
          {categories.map((cat) => {
            const isActive = activeFilters.category === cat.key;
            return (
              <TouchableOpacity
                key={cat.key}
                style={[
                  styles.chip,
                  {
                    backgroundColor: isActive ? theme.colors.primary : theme.colors.surface,
                    borderColor: isActive ? theme.colors.primary : theme.colors.border,
                  },
                ]}
                onPress={() => toggleFilter('category', cat.key)}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: isActive ? theme.colors.textInverse : theme.colors.text },
                  ]}
                >
                  {cat.icon} {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Metadata filter chips */}
      {filterableFields.map((field) => {
        if (field.type !== 'enum' || !field.values?.length) return null;

        return (
          <View key={field.key} style={styles.chipRow}>
            <Text style={[styles.chipGroupLabel, { color: theme.colors.textSecondary }]}>
              {field.label}:
            </Text>
            {field.values.map((value) => {
              const isActive = activeFilters[field.key] === value;
              return (
                <TouchableOpacity
                  key={value}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: isActive ? theme.colors.primary : theme.colors.surface,
                      borderColor: isActive ? theme.colors.primary : theme.colors.border,
                    },
                  ]}
                  onPress={() => toggleFilter(field.key, value)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: isActive ? theme.colors.textInverse : theme.colors.text },
                    ]}
                  >
                    {value}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        );
      })}
    </View>
  );

  const renderHeader = () => (
    <View>
      {/* Search bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={[
            styles.searchInput,
            {
              backgroundColor: theme.colors.surface,
              color: theme.colors.text,
              borderColor: theme.colors.border,
            },
          ]}
          placeholder="Search cards..."
          placeholderTextColor={theme.colors.textSecondary}
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      {/* Filters */}
      {renderFilterChips()}

      {/* Result count */}
      {pagination && (
        <Text style={[styles.resultCount, { color: theme.colors.textSecondary }]}>
          {pagination.total} card{pagination.total !== 1 ? 's' : ''} found
        </Text>
      )}
    </View>
  );

  const renderFooter = () => {
    if (!loadingMore) return null;
    return (
      <View style={styles.footer}>
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  };

  if (loading && cards.length === 0) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <FlatList
        data={cards}
        renderItem={renderCard}
        keyExtractor={(item) => item.cardId}
        numColumns={COLUMNS}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
              No cards found
            </Text>
          </View>
        }
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.5}
        showsVerticalScrollIndicator={false}
      />

      <CardDetailModal
        card={selectedCard}
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: SCREEN_PADDING,
  },
  row: {
    gap: COLUMN_GAP,
    marginBottom: COLUMN_GAP,
  },
  cardCell: {
    alignItems: 'center',
  },
  searchContainer: {
    marginBottom: 12,
  },
  searchInput: {
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 14,
  },
  filterContainer: {
    marginBottom: 12,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  chipGroupLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginRight: 4,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '500',
  },
  resultCount: {
    fontSize: 12,
    marginBottom: 12,
  },
  empty: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
  footer: {
    paddingVertical: 16,
    alignItems: 'center',
  },
});
