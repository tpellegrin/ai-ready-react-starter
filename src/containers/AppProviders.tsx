import type { ReactNode } from 'react';
import { ThemeProvider } from 'styled-components';

import { ToastProvider } from 'components/Toast';
import { NavigationProvider } from 'globals/context/NavigationContext';
import { ProgressBarProvider } from 'globals/context/ProgressBar';
import { I18nProvider } from 'i18n/provider';
import { FontStyles } from 'styles/fonts';
import { GlobalStyle } from 'styles/global';
import { brand } from 'styles/themes/brand';

/**
 * What every page needs, whether or not the product has sessions or an API:
 * theme, fonts, language, toasts and navigation state, in dependency order.
 */
export const AppProviders = ({ children }: { children: ReactNode }) => (
  <ThemeProvider theme={brand}>
    <GlobalStyle />
    <FontStyles />
    <div className="app-root">
      <I18nProvider>
        <ToastProvider>
          <NavigationProvider>
            <ProgressBarProvider>{children}</ProgressBarProvider>
          </NavigationProvider>
        </ToastProvider>
      </I18nProvider>
    </div>
  </ThemeProvider>
);
