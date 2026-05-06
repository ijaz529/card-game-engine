import { GameConfig } from './game-config';

export interface ValidationError {
  path: string;
  message: string;
}

export function validateGameConfig(config: GameConfig): ValidationError[] {
  const errors: ValidationError[] = [];

  // ─── Game Identity ───
  if (!config.game.id) errors.push({ path: 'game.id', message: 'Game ID is required' });
  if (!config.game.name) errors.push({ path: 'game.name', message: 'Game name is required' });
  if (!config.game.sport) errors.push({ path: 'game.sport', message: 'Sport is required' });

  // ─── Theme ───
  if (!config.theme.primary) errors.push({ path: 'theme.primary', message: 'Primary color is required' });
  if (!config.theme.background) errors.push({ path: 'theme.background', message: 'Background color is required' });

  // ─── Cards ───
  if (!config.cards.stats.length) {
    errors.push({ path: 'cards.stats', message: 'At least one stat definition is required' });
  }

  const callableStats = config.cards.stats.filter((s) => s.callable !== false);
  if (!callableStats.length) {
    errors.push({ path: 'cards.stats', message: 'At least one callable stat is required' });
  }

  for (const stat of config.cards.stats) {
    if (!stat.key) errors.push({ path: `cards.stats[${stat.key}]`, message: 'Stat key is required' });
    if (!stat.label) errors.push({ path: `cards.stats[${stat.key}].label`, message: 'Stat label is required' });
    if (!['higher', 'lower'].includes(stat.direction)) {
      errors.push({ path: `cards.stats[${stat.key}].direction`, message: 'Stat direction must be "higher" or "lower"' });
    }
  }

  // Category validation
  if (config.match.dealing.mode === 'category-balanced') {
    if (!config.cards.categories?.length) {
      errors.push({ path: 'cards.categories', message: 'Categories are required when dealing mode is "category-balanced"' });
    }
    if (!config.match.dealing.categoryDistribution) {
      errors.push({ path: 'match.dealing.categoryDistribution', message: 'Category distribution is required when dealing mode is "category-balanced"' });
    }
  }

  // ─── Match ───
  const deckSize = config.match.deckSize;
  if (typeof deckSize === 'number') {
    if (deckSize < 1) errors.push({ path: 'match.deckSize', message: 'Deck size must be positive' });
  } else {
    if (deckSize.min < 1) errors.push({ path: 'match.deckSize.min', message: 'Min deck size must be positive' });
    if (deckSize.max < deckSize.min) errors.push({ path: 'match.deckSize.max', message: 'Max deck size must be >= min' });
    if (deckSize.default < deckSize.min || deckSize.default > deckSize.max) {
      errors.push({ path: 'match.deckSize.default', message: 'Default deck size must be within min-max range' });
    }
  }

  if (!config.match.playerCounts.length) {
    errors.push({ path: 'match.playerCounts', message: 'At least one player count is required' });
  }

  if (!config.match.formats.length) {
    errors.push({ path: 'match.formats', message: 'At least one format is required' });
  }

  for (const diff of config.match.cpuDifficulties) {
    const sum = diff.optimalWeight + diff.worstWeight + diff.randomWeight;
    if (Math.abs(sum - 1) > 0.01) {
      errors.push({
        path: `match.cpuDifficulties[${diff.key}]`,
        message: `Difficulty weights must sum to 1 (got ${sum})`,
      });
    }
  }

  if (config.match.turnTimerSeconds < 5) {
    errors.push({ path: 'match.turnTimerSeconds', message: 'Turn timer must be at least 5 seconds' });
  }

  // ─── Feature Dependencies ───
  if (config.features.marketplace && !config.features.ultimateTeam) {
    errors.push({ path: 'features.marketplace', message: 'Marketplace requires Ultimate Team to be enabled' });
  }
  if (config.features.packs && !config.features.ultimateTeam) {
    errors.push({ path: 'features.packs', message: 'Packs requires Ultimate Team to be enabled' });
  }
  if (config.features.wagers && !config.features.ultimateTeam) {
    errors.push({ path: 'features.wagers', message: 'Wagers requires Ultimate Team to be enabled' });
  }

  // ─── Conditional Config Requirements ───
  if (config.features.ultimateTeam && !config.economy) {
    errors.push({ path: 'economy', message: 'Economy config is required when Ultimate Team is enabled' });
  }
  if (config.features.packs && !config.packs?.length) {
    errors.push({ path: 'packs', message: 'Pack definitions are required when packs feature is enabled' });
  }
  if (config.features.progression && !config.progression) {
    errors.push({ path: 'progression', message: 'Progression config is required when progression is enabled' });
  }
  if (config.features.ultimateTeam && !config.squad) {
    errors.push({ path: 'squad', message: 'Squad config is required when Ultimate Team is enabled' });
  }
  if (config.features.tournaments && !config.tournaments) {
    errors.push({ path: 'tournaments', message: 'Tournament config is required when tournaments are enabled' });
  }
  if (config.features.achievements && !config.achievements?.length) {
    errors.push({ path: 'achievements', message: 'Achievement definitions are required when achievements are enabled' });
  }
  if (config.features.dailyRewards && !config.dailyRewards?.length) {
    errors.push({ path: 'dailyRewards', message: 'Daily reward definitions are required when daily rewards are enabled' });
  }
  if (config.features.wagers && !config.wagers) {
    errors.push({ path: 'wagers', message: 'Wager config is required when wagers are enabled' });
  }
  if (config.features.iap && !config.coinBundles?.length) {
    errors.push({ path: 'coinBundles', message: 'Coin bundles are required when IAP is enabled' });
  }
  if (config.features.fantasy && !config.fantasy) {
    errors.push({ path: 'fantasy', message: 'Fantasy config is required when fantasy is enabled' });
  }

  // ─── Multi-player validation ───
  if (config.features.multiPlayer) {
    const hasMultiFormat = config.match.formats.some(
      (f) => f.playerCount && f.playerCount > 2,
    );
    if (!hasMultiFormat) {
      errors.push({
        path: 'match.formats',
        message: 'At least one format with playerCount > 2 is required when multiPlayer is enabled',
      });
    }
    if (!config.match.playerCounts.some((c) => c > 2)) {
      errors.push({
        path: 'match.playerCounts',
        message: 'Player counts must include a value > 2 when multiPlayer is enabled',
      });
    }
  }

  // ─── Squad composition validation ───
  if (config.squad?.composition && config.cards.categories) {
    const totalComposition = Object.values(config.squad.composition).reduce((a, b) => a + b, 0);
    if (totalComposition > config.squad.size) {
      errors.push({
        path: 'squad.composition',
        message: `Total composition requirements (${totalComposition}) exceed squad size (${config.squad.size})`,
      });
    }
    for (const [catKey, count] of Object.entries(config.squad.composition)) {
      if (!config.cards.categories.find((c) => c.key === catKey)) {
        errors.push({
          path: `squad.composition.${catKey}`,
          message: `Category "${catKey}" in composition is not defined in cards.categories`,
        });
      }
    }
  }

  return errors;
}

/**
 * Validate and throw if invalid.
 */
export function assertValidConfig(config: GameConfig): void {
  const errors = validateGameConfig(config);
  if (errors.length > 0) {
    const messages = errors.map((e) => `  - ${e.path}: ${e.message}`).join('\n');
    throw new Error(`Invalid GameConfig:\n${messages}`);
  }
}
