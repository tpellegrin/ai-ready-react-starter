/** @vitest-environment jsdom */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { appConfig } from 'config';
import { renderApp } from 'test/app';

import { PublicPageLayout } from './index';

window.HTMLElement.prototype.scrollTo = vi.fn();

const Page = () => (
  <PublicPageLayout>
    <h1>Opening hours</h1>
  </PublicPageLayout>
);

describe('PublicPageLayout', () => {
  it('puts a header, one main part and a footer around the page', async () => {
    renderApp({ pages: [{ path: '/', Component: Page }] });
    const main = await screen.findByRole('main');
    expect(within(main).getByRole('heading', { level: 1 })).toBeVisible();
    expect(
      within(screen.getByRole('banner')).getByRole('navigation', {
        name: 'Main',
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toHaveTextContent(
      appConfig.appName,
    );
  });

  it('lets a keyboard skip the header', async () => {
    renderApp({ pages: [{ path: '/', Component: Page }] });
    const main = await screen.findByRole('main');
    const user = userEvent.setup();
    await user.tab();
    expect(document.activeElement).toHaveAccessibleName('Skip to content');
    await user.keyboard('{Enter}');
    expect(main.contains(document.activeElement)).toBe(true);
  });
});
