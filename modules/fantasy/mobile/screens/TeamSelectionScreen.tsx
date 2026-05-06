import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { FantasySelection } from '@card-game/core';
import { useTheme, useGameConfig, getApi } from '@card-game/mobile';

interface AvailableEntity {
  entityId: string;
  name: string;
  position: string;
  credits: number;
  team?: string;
}

interface TeamSelectionScreenProps {
  entryId: string;
  availableEntities: AvailableEntity[];
  initialSelections?: FantasySelection[];
  initialCaptainId?: string;
  initialViceCaptainId?: string;
  onSave: () => void;
}

export function TeamSelectionScreen({
  entryId,
  availableEntities,
  initialSelections = [],
  initialCaptainId,
  initialViceCaptainId,
  onSave,
}: TeamSelectionScreenProps) {
  const theme = useTheme();
  const config = useGameConfig();
  const fantasyConfig = config.fantasy;

  const teamSize = fantasyConfig?.teamSize ?? 11;
  const creditBudget = fantasyConfig?.creditBudget ?? 100;
  const positionRequirements = fantasyConfig?.positionRequirements ?? {};

  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set(initialSelections.map((s) => s.entityId)),
  );
  const [captainId, setCaptainId] = useState<string | null>(
    initialCaptainId ?? null,
  );
  const [viceCaptainId, setViceCaptainId] = useState<string | null>(
    initialViceCaptainId ?? null,
  );
  const [saving, setSaving] = useState(false);

  const selectedEntities = useMemo(
    () => availableEntities.filter((e) => selectedIds.has(e.entityId)),
    [availableEntities, selectedIds],
  );

  const creditsUsed = useMemo(
    () => selectedEntities.reduce((sum, e) => sum + e.credits, 0),
    [selectedEntities],
  );

  const creditsRemaining = creditBudget - creditsUsed;

  const positionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of selectedEntities) {
      counts[e.position] = (counts[e.position] ?? 0) + 1;
    }
    return counts;
  }, [selectedEntities]);

  const toggleSelection = useCallback(
    (entity: AvailableEntity) => {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(entity.entityId)) {
          next.delete(entity.entityId);
          // Clear captain/VC if removed
          if (captainId === entity.entityId) setCaptainId(null);
          if (viceCaptainId === entity.entityId) setViceCaptainId(null);
        } else {
          if (next.size >= teamSize) {
            Alert.alert('Team Full', `Maximum ${teamSize} selections allowed.`);
            return prev;
          }
          if (entity.credits > creditsRemaining) {
            Alert.alert('Insufficient Budget', 'Not enough credits remaining.');
            return prev;
          }
          // Check position max
          const posReq = positionRequirements[entity.position];
          if (posReq) {
            const currentCount = positionCounts[entity.position] ?? 0;
            if (currentCount >= posReq.max) {
              Alert.alert(
                'Position Limit',
                `Maximum ${posReq.max} ${entity.position} allowed.`,
              );
              return prev;
            }
          }
          next.add(entity.entityId);
        }
        return next;
      });
    },
    [teamSize, creditsRemaining, positionRequirements, positionCounts, captainId, viceCaptainId],
  );

  const handleSetCaptain = useCallback(
    (entityId: string) => {
      if (!selectedIds.has(entityId)) return;
      if (viceCaptainId === entityId) setViceCaptainId(null);
      setCaptainId(entityId);
    },
    [selectedIds, viceCaptainId],
  );

  const handleSetViceCaptain = useCallback(
    (entityId: string) => {
      if (!selectedIds.has(entityId)) return;
      if (captainId === entityId) setCaptainId(null);
      setViceCaptainId(entityId);
    },
    [selectedIds, captainId],
  );

  const handleSave = useCallback(async () => {
    if (selectedIds.size !== teamSize) {
      Alert.alert('Incomplete Team', `Select exactly ${teamSize} players.`);
      return;
    }
    if (!captainId) {
      Alert.alert('No Captain', 'Select a captain for your team.');
      return;
    }

    setSaving(true);
    try {
      const selections: FantasySelection[] = selectedEntities.map((e) => ({
        entityId: e.entityId,
        name: e.name,
        position: e.position,
        credits: e.credits,
        points: 0,
      }));

      const api = getApi();
      await api.put(`/fantasy/entries/${entryId}/team`, {
        selections,
        captainId,
        viceCaptainId: viceCaptainId ?? undefined,
      });

      Alert.alert('Team Saved', 'Your team has been saved successfully.');
      onSave();
    } catch (error: any) {
      Alert.alert(
        'Save Failed',
        error.response?.data?.message || 'Could not save team.',
      );
    } finally {
      setSaving(false);
    }
  }, [selectedIds, selectedEntities, captainId, viceCaptainId, entryId, teamSize, onSave]);

  const renderEntity = ({ item }: { item: AvailableEntity }) => {
    const isSelected = selectedIds.has(item.entityId);
    const isCaptain = captainId === item.entityId;
    const isVC = viceCaptainId === item.entityId;

    return (
      <TouchableOpacity
        style={[
          styles.entityRow,
          {
            backgroundColor: isSelected ? theme.colors.primary + '15' : theme.colors.surface,
            borderColor: isSelected ? theme.colors.primary : theme.colors.border,
          },
        ]}
        onPress={() => toggleSelection(item)}
      >
        <View style={styles.entityInfo}>
          <Text style={[styles.entityName, { color: theme.colors.text }]}>
            {item.name}
          </Text>
          <Text style={[styles.entityPosition, { color: theme.colors.textSecondary }]}>
            {item.position}
            {item.team ? ` - ${item.team}` : ''}
          </Text>
        </View>

        <Text style={[styles.entityCredits, { color: theme.colors.text }]}>
          {item.credits}
        </Text>

        {isSelected && (
          <View style={styles.roleButtons}>
            <TouchableOpacity
              style={[
                styles.roleButton,
                {
                  backgroundColor: isCaptain ? theme.colors.accent : theme.colors.surface,
                  borderColor: theme.colors.accent,
                },
              ]}
              onPress={() => handleSetCaptain(item.entityId)}
            >
              <Text
                style={[
                  styles.roleButtonText,
                  { color: isCaptain ? '#FFFFFF' : theme.colors.accent },
                ]}
              >
                C
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.roleButton,
                {
                  backgroundColor: isVC ? theme.colors.secondary : theme.colors.surface,
                  borderColor: theme.colors.secondary,
                },
              ]}
              onPress={() => handleSetViceCaptain(item.entityId)}
            >
              <Text
                style={[
                  styles.roleButtonText,
                  { color: isVC ? '#FFFFFF' : theme.colors.secondary },
                ]}
              >
                VC
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Budget & Team Status Bar */}
      <View style={[styles.statusBar, { backgroundColor: theme.colors.surface }]}>
        <View style={styles.statusItem}>
          <Text style={[styles.statusLabel, { color: theme.colors.textSecondary }]}>
            Players
          </Text>
          <Text
            style={[
              styles.statusValue,
              {
                color:
                  selectedIds.size === teamSize
                    ? theme.colors.accent
                    : theme.colors.text,
              },
            ]}
          >
            {selectedIds.size}/{teamSize}
          </Text>
        </View>
        <View style={styles.statusItem}>
          <Text style={[styles.statusLabel, { color: theme.colors.textSecondary }]}>
            Credits Left
          </Text>
          <Text
            style={[
              styles.statusValue,
              {
                color:
                  creditsRemaining < 0 ? theme.colors.error : theme.colors.text,
              },
            ]}
          >
            {creditsRemaining}
          </Text>
        </View>
      </View>

      {/* Position Requirements */}
      {Object.keys(positionRequirements).length > 0 && (
        <View style={styles.positionBar}>
          {Object.entries(positionRequirements).map(([position, req]) => {
            const count = positionCounts[position] ?? 0;
            const isMet = count >= req.min;
            return (
              <View key={position} style={styles.positionChip}>
                <Text
                  style={[
                    styles.positionText,
                    {
                      color: isMet ? theme.colors.accent : theme.colors.textSecondary,
                    },
                  ]}
                >
                  {position}: {count}/{req.min}-{req.max}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      {/* Entity List */}
      <FlatList
        data={availableEntities}
        renderItem={renderEntity}
        keyExtractor={(item) => item.entityId}
        contentContainerStyle={styles.listContent}
      />

      {/* Save Button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.saveButton,
            {
              backgroundColor: theme.colors.primary,
              opacity: saving || selectedIds.size !== teamSize ? 0.6 : 1,
            },
          ]}
          onPress={handleSave}
          disabled={saving || selectedIds.size !== teamSize}
        >
          {saving ? (
            <ActivityIndicator color={theme.colors.textInverse} size="small" />
          ) : (
            <Text style={[styles.saveButtonText, { color: theme.colors.textInverse }]}>
              Save Team
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  statusBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 14,
  },
  statusItem: {
    alignItems: 'center',
  },
  statusLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  statusValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  positionBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  positionChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  positionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
    gap: 6,
  },
  entityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  entityInfo: {
    flex: 1,
  },
  entityName: {
    fontSize: 14,
    fontWeight: '600',
  },
  entityPosition: {
    fontSize: 11,
    marginTop: 2,
  },
  entityCredits: {
    fontSize: 15,
    fontWeight: '700',
    marginRight: 10,
  },
  roleButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  roleButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  roleButtonText: {
    fontSize: 11,
    fontWeight: '800',
  },
  footer: {
    padding: 16,
  },
  saveButton: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
