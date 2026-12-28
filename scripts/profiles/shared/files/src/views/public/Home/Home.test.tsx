/** @vitest-environment jsdom */
import { screen, within } from '@testing-library/react';

import { appConfig } from 'config';
import { paths } from 'globals/paths';
import { renderApp } from 'test/app';

window.HTMLElement.prototype.scrollTo = vi.fn();

describe('Home page', () => {
  it('is the start page of everyone, with header and footer', async () => {
    renderApp({ initialPath: paths.index });
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: `Welcome to ${appConfig.appName}`,
      }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('banner')).getByRole('link', { name: 'Home' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });
});
