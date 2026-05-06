import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { useGameConfig } from '../providers/GameConfigProvider';

interface CoinBalanceProps {
  balance: number;
  onPress?: () => void;
  compact?: boolean;
}

export function CoinBalance({ balance, onPress, compact = false }: CoinBalanceProps) {
  const theme = useTheme();
  const config = useGameConfig();

  const icon = config.economy?.currency.icon || '🪙';
  const formatted = balance >= 1000 ? `${(balance / 1000).toFixed(1)}k` : String(balance);

  const content = (
    <View style={[styles.container, { backgroundColor: theme.colors.surface }]}>
      <Text style={styles.icon}>{icon}</Text>
      <Text style={[styles.amount, { color: theme.colors.text }]}>
        {compact ? formatted : balance.toLocaleString()}
      </Text>
      {onPress && <Text style={[styles.plus, { color: theme.colors.accent }]}>+</Text>}
    </View>
  );

  if (onPress) {
    return <TouchableOpacity onPress={onPress} activeOpacity={0.7}>{content}</TouchableOpacity>;
  }

  return content;
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 4,
  },
  icon: { fontSize: 14 },
  amount: { fontSize: 14, fontWeight: '700' },
  plus: { fontSize: 16, fontWeight: '700', marginLeft: 2 },
});
