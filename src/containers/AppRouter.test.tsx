/** @vitest-environment jsdom */
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { ApiError } from 'api/http';
import { useAuth } from 'auth/useAuth';
import type { RouteTable } from 'containers/routing/types';
import { RequireAuth } from 'guards/RequireAuth';
import { renderApp } from 'test/app';
import { createFakeAuthAdapter, testUser } from 'test/auth';
import { runDetached } from 'utils/async';

window.HTMLElement.prototype.scrollTo = vi.fn();

/** Shows where the router is, so tests can assert the URL. */
const Page = ({ name, children }: { name: string; children?: ReactNode }) => {
  const { pathname, search } = useLocation();
  return (
    <main>
      <h1>{name}</h1>
      <p data-testid="location">{`${pathname}${search}`}</p>
      {children}
    </main>
  );
};

const SignInPage = () => {
  const { signIn } = useAuth();
  return (
    <main>
      <h1>Sign in page</h1>
      <button
        type="button"
        onClick={() =>
          runDetached(signIn({ email: 'ada@example.com', password: 'secret' }))
        }
      >
        Sign in
      </button>
    </main>
  );
};

const OnboardingPage = () => {
  const { completeOnboarding } = useAuth();
  return (
    <main>
      <h1>Onboarding</h1>
      <button type="button" onClick={() => runDetached(completeOnboarding())}>
        Finish
      </button>
    </main>
  );
};

const routes: RouteTable = {
  guest: [
    {
      path: '/',
      element: (
        <Page name="Guest home">
          <Link to="/settings?tab=profile">Your profile</Link>
        </Page>
      ),
    },
    { path: '/sign-in', Component: SignInPage },
  ],
  onboarding: [{ path: '/flow/onboarding/welcome', Component: OnboardingPage }],
  user: [
    { path: '/', element: <Page name="User home" /> },
    { path: '/settings', element: <Page name="Settings" /> },
  ],
};

const heading = (name: string) =>
  screen.findByRole('heading', { level: 1, name });

describe('AppRouter', () => {
  it('renders guest routes when signed out', async () => {
    renderApp({ routes });
    expect(await heading('Guest home')).toBeInTheDocument();
  });

  it('renders user routes when signed in', async () => {
    renderApp({ routes, adapter: createFakeAuthAdapter({ user: testUser }) });
    expect(await heading('User home')).toBeInTheDocument();
  });

  it('redirects to the first onboarding step when the user needs onboarding', async () => {
    renderApp({
      routes,
      adapter: createFakeAuthAdapter({
        user: { ...testUser, needsOnboarding: true },
      }),
    });
    expect(await heading('Onboarding')).toBeInTheDocument();
  });

  it('keeps a deep-linked protected destination across sign-in', async () => {
    const user = userEvent.setup();
    renderApp({ routes, initialPath: '/settings?tab=profile' });

    await user.click(await screen.findByRole('button', { name: 'Sign in' }));

    expect(await heading('Settings')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/settings?tab=profile',
    );
  });

  it('says nothing about a missing page on the way to sign-in', async () => {
    renderApp({ routes, initialPath: '/settings' });

    // The address that led here is still fading out.
    expect(await heading('Sign in page')).toBeInTheDocument();
    expect(screen.queryByText('Page not found')).not.toBeInTheDocument();
  });

  it('guards one page of an open group, and comes back to it', async () => {
    const user = userEvent.setup();
    const drafts = (
      <RequireAuth>
        <Page name="Drafts" />
      </RequireAuth>
    );
    const { router } = renderApp({
      routes: {
        ...routes,
        guest: [...routes.guest, { path: '/drafts', element: drafts }],
        user: [...routes.user, { path: '/drafts', element: drafts }],
      },
      initialPath: '/drafts?tab=old',
    });

    const button = await screen.findByRole('button', { name: 'Sign in' });
    const { pathname, search } = router().state.location;
    expect(pathname + search).toBe('/sign-in?returnTo=%2Fdrafts%3Ftab%3Dold');

    await user.click(button);
    expect(await heading('Drafts')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/drafts?tab=old');
  });

  it('leads to sign-in also when the page is asked for again meanwhile', async () => {
    const { router } = renderApp({ routes });
    await heading('Guest home');

    let isAskedAgain = false;
    router().subscribe(({ location }) => {
      if (isAskedAgain || location.pathname !== '/sign-in') return;
      isAskedAgain = true;
      runDetached(router().navigate('/settings'));
    });
    await act(() => router().navigate('/settings'));

    expect(await heading('Sign in page')).toBeInTheDocument();
    expect(isAskedAgain).toBe(true);
  });

  it('sends a signed-in user from a guest-only path to home after sign-in', async () => {
    const user = userEvent.setup();
    renderApp({ routes, initialPath: '/sign-in' });

    await user.click(await screen.findByRole('button', { name: 'Sign in' }));

    expect(await heading('User home')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
  });

  it.each([
    '/sign-in?returnTo=//evil.example/phish',
    '/sign-in?returnTo=https%3A%2F%2Fevil.example',
    '/sign-in?returnTo=%2Funknown',
  ])('ignores unsafe or unknown returnTo targets (%s)', async (initialPath) => {
    const user = userEvent.setup();
    renderApp({ routes, initialPath });

    await user.click(await screen.findByRole('button', { name: 'Sign in' }));

    expect(await heading('User home')).toBeInTheDocument();
  });

  it('shows Not Found for paths no route group defines', async () => {
    renderApp({ routes, initialPath: '/does-not-exist' });
    expect(await heading('Page not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go back home' })).toHaveAttribute(
      'href',
      '/',
    );
  });

  it('announces loading while the session is restored', async () => {
    const adapter = createFakeAuthAdapter();
    let resolveRestore: (user: null) => void = () => undefined;
    adapter.restoreSession.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRestore = resolve;
        }),
    );
    renderApp({ routes, adapter });

    expect(await screen.findByRole('status')).toHaveTextContent('Loading…');
    resolveRestore(null);
    expect(await heading('Guest home')).toBeInTheDocument();
  });

  it('shows a recoverable error when restoring the session fails', async () => {
    const user = userEvent.setup();
    const adapter = createFakeAuthAdapter({ user: testUser });
    adapter.restoreSession.mockRejectedValueOnce(
      new ApiError({ kind: 'network', method: 'GET', url: '/api/session' }),
    );
    renderApp({ routes, adapter });

    expect(await heading("We couldn't check your session")).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      "We couldn't reach the server",
    );
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await heading('User home')).toBeInTheDocument();
    expect(adapter.restoreSession).toHaveBeenCalledTimes(2);
  });

  describe('destination behind required onboarding', () => {
    const needsOnboarding = () =>
      createFakeAuthAdapter({ needsOnboarding: true });
    const finishOnboarding = async (
      user: ReturnType<typeof userEvent.setup>,
    ) => {
      expect(await heading('Onboarding')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Finish' }));
    };

    it('protected deep link with query → sign-in → onboarding → the deep link', async () => {
      const user = userEvent.setup();
      renderApp({
        routes,
        adapter: needsOnboarding(),
        initialPath: '/settings?tab=profile&sort=name',
      });

      await user.click(await screen.findByRole('button', { name: 'Sign in' }));
      await finishOnboarding(user);

      expect(await heading('Settings')).toBeInTheDocument();
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/settings?tab=profile&sort=name',
      );
    });

    it('a link on a page that was already open → sign-in → onboarding → the page it names', async () => {
      const user = userEvent.setup();
      renderApp({ routes, adapter: needsOnboarding() });

      await user.click(
        await screen.findByRole('link', { name: 'Your profile' }),
      );
      await user.click(await screen.findByRole('button', { name: 'Sign in' }));
      await finishOnboarding(user);

      expect(await heading('Settings')).toBeInTheDocument();
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/settings?tab=profile',
      );
    });

    it('a restored session that must onboard returns to the page it opened', async () => {
      const user = userEvent.setup();
      renderApp({
        routes,
        adapter: createFakeAuthAdapter({
          user: { ...testUser, needsOnboarding: true },
        }),
        initialPath: '/settings?tab=billing',
      });

      await finishOnboarding(user);

      expect(await heading('Settings')).toBeInTheDocument();
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/settings?tab=billing',
      );
    });

    it.each([
      '/sign-in?returnTo=//evil.example/phish',
      '/sign-in?returnTo=https%3A%2F%2Fevil.example',
      '/sign-in?returnTo=%2Funknown',
      '/sign-in',
    ])(
      'unsafe or missing destinations fall back to home after onboarding (%s)',
      async (initialPath) => {
        const user = userEvent.setup();
        renderApp({ routes, adapter: needsOnboarding(), initialPath });

        await user.click(
          await screen.findByRole('button', { name: 'Sign in' }),
        );
        await finishOnboarding(user);

        expect(await heading('User home')).toBeInTheDocument();
        expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
      },
    );

    it('keeps the user on onboarding when completing it fails', async () => {
      const user = userEvent.setup();
      const adapter = needsOnboarding();
      adapter.completeOnboarding.mockRejectedValueOnce(new Error('offline'));
      renderApp({ routes, adapter, initialPath: '/settings' });
      vi.spyOn(console, 'error').mockImplementation(() => undefined);

      await user.click(await screen.findByRole('button', { name: 'Sign in' }));
      await finishOnboarding(user);
      expect(await heading('Onboarding')).toBeInTheDocument();

      // The destination survives the failed attempt.
      await user.click(screen.getByRole('button', { name: 'Finish' }));
      expect(await heading('Settings')).toBeInTheDocument();
    });
  });
});
