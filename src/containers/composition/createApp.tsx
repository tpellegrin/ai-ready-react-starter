import type { ReactElement } from 'react';

import { createQueryClient } from 'api/queryClient';
import { appConfig } from 'config';
import { App } from 'containers/App';

import { createAuthAdapter } from './createAuthAdapter';

/**
 * Composition root: builds the application's dependencies (auth adapter,
 * query client) and hands them to the shell. main.tsx renders the result.
 */
export const createApp = async (): Promise<ReactElement> => (
  <App
    authAdapter={await createAuthAdapter(appConfig)}
    queryClient={createQueryClient()}
  />
);
