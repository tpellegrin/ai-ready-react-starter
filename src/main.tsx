import 'modern-normalize/modern-normalize.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { createApp } from 'containers/composition/createApp';
import { startMocking } from 'containers/composition/startMocking';
import { loadLocale, setLocale, t } from 'i18n';
import { detectLocale } from 'i18n/provider';
import { reportUnexpectedError } from 'utils/async';

/**
 * Bootstrap: start optional mocks, load the user's language, build the app
 * with its dependencies (composition/createApp.tsx) and render it.
 * Configuration errors fail here with a message instead of a blank page.
 */
const bootstrap = async (root: HTMLElement) => {
  const locale = detectLocale();
  await Promise.all([
    startMocking(),
    // Without its texts the app starts in English.
    loadLocale(locale).then(() => setLocale(locale), reportUnexpectedError),
  ]);
  const app = await createApp();
  createRoot(root).render(<StrictMode>{app}</StrictMode>);
};

const renderStartupError = (root: HTMLElement, error: unknown) => {
  reportUnexpectedError(error);
  const message = document.createElement('p');
  message.setAttribute('role', 'alert');
  message.textContent = t('errors.startup');
  root.replaceChildren(message);
};

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element in index.html');
bootstrap(root).catch((error: unknown) => renderStartupError(root, error));
