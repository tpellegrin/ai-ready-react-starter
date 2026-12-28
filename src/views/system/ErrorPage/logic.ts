import { useState } from 'react';

import { refetchAppFiles } from 'utils/appFiles';
import { runDetached } from 'utils/async';

/**
 * A lazy route's chunk failed to load: typically a deploy replaced the hashed
 * files this tab still references, or the network dropped. Reloading fetches
 * the current version. Messages differ per browser (Chromium, Firefox, Safari).
 */
const CHUNK_LOAD_MESSAGES = [
  'Failed to fetch dynamically imported module',
  'error loading dynamically imported module',
  'Importing a module script failed',
];

export const isChunkLoadError = (error: unknown): boolean =>
  error instanceof Error &&
  CHUNK_LOAD_MESSAGES.some((message) => error.message.includes(message));

/**
 * Loads the app anew. If nobody answers, the app stays and says so. Whoever
 * asks again gets the reload in any case: the answer may have been kept from
 * the app, for example by a content security policy.
 */
export const useAppReload = () => {
  const [state, setState] = useState<'idle' | 'reloading' | 'offline'>('idle');
  const reload = async () => {
    setState('reloading');
    const isAnswered = await refetchAppFiles();
    if (isAnswered || state === 'offline') window.location.reload();
    else setState('offline');
  };
  return {
    isReloading: state === 'reloading',
    isOffline: state === 'offline',
    handleReload: () => runDetached(reload()),
  };
};
