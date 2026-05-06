import { useCallback, useEffect, useState } from 'react';
import type { GameStorage } from '../services/storage';

const KEY = 'how_to_play_seen';

/**
 * Manages the How-to-Play modal's visible state with first-visit auto-show
 * persistence. The flag is stored under the game's namespaced storage so each
 * game tracks its own first-visit independently.
 *
 * Pass the storage helper from `createStorage(config.game.id)`.
 *
 * Returns:
 *   - `visible`: whether the modal should be shown right now
 *   - `open()`: manually open the modal (e.g. from a "How to Play" button)
 *   - `close()`: dismiss the modal and persist the seen flag
 */
export function useHowToPlay(storage: GameStorage) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    storage.get(KEY).then((seen) => {
      if (!seen) setVisible(true);
    });
  }, [storage]);

  const open = useCallback(() => setVisible(true), []);
  const close = useCallback(() => {
    storage.set(KEY, '1');
    setVisible(false);
  }, [storage]);

  return { visible, open, close };
}
