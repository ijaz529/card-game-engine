import type { CategoryDefinition } from '../types/card';

export type DeckSplit = Record<string, number>;

/**
 * Default category-split strategy: divide `total` evenly across the provided
 * categories, giving any remainder to the first categories. Returns a map of
 * category key → count.
 *
 * For category-based games that need a fixed per-category split (cricket
 * needs 4 Batsmen / 4 Bowlers / 3 All-Rounders for an 11-card deck),
 * implement a custom strategy and pass it to the lobby. See cricket's
 * `getCategorySplitForDeck` for an example of weighted scaling.
 */
export function defaultEvenSplit(total: number, categories: CategoryDefinition[]): DeckSplit {
  if (categories.length === 0) return {};
  const base = Math.floor(total / categories.length);
  const remainder = total % categories.length;
  const split: DeckSplit = {};
  categories.forEach((cat, i) => {
    split[cat.key] = base + (i < remainder ? 1 : 0);
  });
  return split;
}
