/** @vitest-environment jsdom */
import { act, screen } from '@testing-library/react';

import type { User } from 'auth/types';
import { paths } from 'globals/paths';
import { renderApp } from 'test/app';
import { createFakeAuthAdapter, testUser } from 'test/auth';

import { AccountLink } from './index';

const pages = [{ path: '/about', Component: AccountLink }];

describe('AccountLink', () => {
  it('offers signing in, also while the session is checked, then the app', async () => {
    const adapter = createFakeAuthAdapter();
    let answer: (user: User | null) => void = () => undefined;
    adapter.restoreSession.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    renderApp({ adapter, pages, initialPath: '/about' });
    const link = await screen.findByRole('link', { name: 'Sign in' });
    expect(link).toHaveAttribute('href', paths.signIn);

    await act(() => {
      answer(testUser);
      return Promise.resolve();
    });
    expect(
      await screen.findByRole('link', { name: 'Open the app' }),
    ).toHaveAttribute('href', paths.dashboard);
  });
});
