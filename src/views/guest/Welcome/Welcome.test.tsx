/** @vitest-environment jsdom */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { paths } from 'globals/paths';
import { renderApp } from 'test/app';
import { GuestRoutes } from 'views/guest';

window.HTMLElement.prototype.scrollTo = vi.fn();

describe('Welcome page', () => {
  it('is where guests start (not the DemoHub), and leads to sign-in', async () => {
    const user = userEvent.setup();
    const { router } = renderApp({
      routes: { guest: GuestRoutes, onboarding: [], user: [] },
    });
    await user.click(
      await screen.findByRole('button', { name: /get started/i }),
    );
    expect(screen.queryByTestId('demo-hub-badge')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(router().state.location.pathname).toBe(paths.signIn),
    );
  });
});
