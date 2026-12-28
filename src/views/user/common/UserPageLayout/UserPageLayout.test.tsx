/** @vitest-environment jsdom */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ApiError } from 'api/http';
import { paths } from 'globals/paths';
import { createFakeAuthAdapter, testUser } from 'test/auth';
import { renderWithProviders } from 'test/utils';

import { UserPageLayout } from './index';

const renderLayout = () => {
  const adapter = createFakeAuthAdapter({ user: testUser });
  renderWithProviders(
    <UserPageLayout title="Page">
      <p>Content</p>
    </UserPageLayout>,
    { route: paths.dashboard, authAdapter: adapter },
  );
  return adapter;
};

const signOutButton = () => screen.getByRole('button', { name: /sign/i });

describe('UserPageLayout sign-out', () => {
  it('shows progress while the server ends the session', async () => {
    const user = userEvent.setup();
    const adapter = renderLayout();
    let finish: () => void = () => undefined;
    adapter.signOut.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    await screen.findByRole('heading', { level: 1, name: 'Page' });

    await user.click(signOutButton());

    await waitFor(() =>
      expect(signOutButton()).toHaveAccessibleName('Signing out…'),
    );
    expect(signOutButton()).toHaveAttribute('aria-disabled', 'true');
    await user.click(signOutButton());
    finish();
    await waitFor(() => expect(adapter.signOut).toHaveBeenCalledTimes(1));
  });

  it('explains a failed sign-out and lets the user try again', async () => {
    const user = userEvent.setup();
    const adapter = renderLayout();
    adapter.signOut.mockRejectedValueOnce(
      new ApiError({ kind: 'network', method: 'DELETE', url: '/api/session' }),
    );
    await screen.findByRole('heading', { level: 1, name: 'Page' });

    await user.click(signOutButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "We couldn't sign you out",
    );
    expect(signOutButton()).toHaveAccessibleName('Sign out');

    await user.click(signOutButton());
    await waitFor(() => expect(adapter.signOut).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
});

describe('UserPageLayout page context', () => {
  const open = (route: string) =>
    renderWithProviders(
      <UserPageLayout>
        <h1>Record</h1>
      </UserPageLayout>,
      {
        route,
        authAdapter: createFakeAuthAdapter({ user: testUser }),
      },
    );
  const homeLink = () => screen.findByRole('link', { name: 'Dashboard' });

  it('marks the current page, and leaves the h1 to content that brings one', async () => {
    open(paths.dashboard);
    expect(await homeLink()).toHaveAttribute('aria-current', 'page');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('does not mark a page the user is not on', async () => {
    open('/elsewhere');
    expect(await homeLink()).not.toHaveAttribute('aria-current');
  });
});
