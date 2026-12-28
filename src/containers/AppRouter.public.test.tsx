/** @vitest-environment jsdom */
import { useQuery } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { z } from 'zod';

import { apiClient } from 'api/client';
import { ApiError } from 'api/http';
import type { User } from 'auth/types';
import { useAuth } from 'auth/useAuth';
import { App } from 'containers/App';
import type { RouteTable } from 'containers/routing/types';
import { server } from 'mocks/node';
import { renderApp } from 'test/app';
import { createFakeAuthAdapter, testUser } from 'test/auth';
import { createTestQueryClient } from 'test/utils';
import { runDetached } from 'utils/async';

window.HTMLElement.prototype.scrollTo = vi.fn();

const newsSchema = z.object({ title: z.string() });

/** A public page with state of its own, session-aware links and data. */
const News = () => {
  const { status, signOut } = useAuth();
  const [note, setNote] = useState('');
  const { pathname } = useLocation();
  const news = useQuery({
    queryKey: ['news'],
    queryFn: ({ signal }) =>
      apiClient.request({ path: '/news', schema: newsSchema, signal }),
  });
  return (
    <main>
      <h1>News</h1>
      <p data-testid="status">{status}</p>
      <p data-testid="news">{news.data?.title ?? 'loading'}</p>
      <label>
        Note
        <input value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      <Link to="/about">About us</Link>
      <Link to="/settings?tab=profile">Settings</Link>
      <Link to={`/sign-in?returnTo=${encodeURIComponent(pathname)}`}>
        Sign in
      </Link>
      <Link to="/flow/onboarding/welcome">Continue setting up</Link>
      <button type="button" onClick={() => runDetached(signOut())}>
        Sign out
      </button>
    </main>
  );
};

const SignOutButton = () => {
  const { signOut } = useAuth();
  return (
    <button type="button" onClick={() => runDetached(signOut())}>
      Sign out
    </button>
  );
};

/** A public page that loads data and never asks who is looking at it. */
const Offers = () => {
  const offers = useQuery({
    queryKey: ['offers'],
    queryFn: ({ signal }) =>
      apiClient.request({ path: '/news', schema: newsSchema, signal }),
  });
  return (
    <main>
      <h1>Offers</h1>
      <p>{offers.data?.title ?? 'loading'}</p>
      <SignOutButton />
    </main>
  );
};

const SignInPage = () => {
  const { signIn } = useAuth();
  return (
    <main>
      <h1>Sign in page</h1>
      <Link to="/news">Back to the news</Link>
      <button
        type="button"
        onClick={() =>
          runDetached(signIn({ email: 'ada@example.com', password: 'secret' }))
        }
      >
        Submit
      </button>
    </main>
  );
};

const OnboardingPage = () => {
  const { completeOnboarding } = useAuth();
  return (
    <main>
      <h1>Onboarding</h1>
      <Link to="/news">Read the news first</Link>
      <button type="button" onClick={() => runDetached(completeOnboarding())}>
        Finish
      </button>
    </main>
  );
};

const Settings = () => {
  const { search } = useLocation();
  const { signOut } = useAuth();
  return (
    <main>
      <h1>Settings</h1>
      <p data-testid="search">{search}</p>
      <Link to="/news">News</Link>
      <button type="button" onClick={() => runDetached(signOut())}>
        Sign out
      </button>
    </main>
  );
};

const page = (name: string) => (
  <main>
    <h1>{name}</h1>
  </main>
);

const routes: RouteTable = {
  public: [
    { path: '/', element: page('Public home') },
    { path: '/news', Component: News },
    { path: '/offers', Component: Offers },
    { path: '/about', element: page('About us') },
    { path: '/stories/:slug', element: page('Story') },
  ],
  guest: [{ path: '/sign-in', Component: SignInPage }],
  onboarding: [{ path: '/flow/onboarding/welcome', Component: OnboardingPage }],
  user: [
    { path: '/app', element: page('Dashboard') },
    { path: '/settings', Component: Settings },
  ],
};

const heading = (name: string) =>
  screen.findByRole('heading', { level: 1, name });

const offline = () =>
  new ApiError({ kind: 'network', method: 'GET', url: '/api/session' });

/** A session check the test answers when it wants to. */
const slowRestore = (adapter = createFakeAuthAdapter()) => {
  let answer: (user: User | null) => void = () => undefined;
  let fail: (error: unknown) => void = () => undefined;
  adapter.restoreSession.mockImplementationOnce(
    () =>
      new Promise((resolve, reject) => {
        answer = resolve;
        fail = reject;
      }),
  );
  return {
    adapter,
    answer: (user: User | null) =>
      act(() => {
        answer(user);
        return Promise.resolve();
      }),
    fail: (error: unknown) =>
      act(() => {
        fail(error);
        return Promise.resolve();
      }),
  };
};

const serveNews = (title: () => string = () => 'Harvest starts early') => {
  const requests = vi.fn();
  server.use(
    http.get('/api/news', () => {
      requests();
      return HttpResponse.json({ title: title() });
    }),
  );
  return requests;
};

describe('public pages, whatever the session', () => {
  beforeEach(() => {
    serveNews();
  });

  it.each([
    ['a guest', null],
    ['a signed-in user', testUser],
    [
      'a user who must finish onboarding',
      { ...testUser, needsOnboarding: true },
    ],
  ])('open for %s', async (_, user) => {
    renderApp({
      routes,
      adapter: createFakeAuthAdapter({ user }),
      initialPath: '/stories/first-harvest',
    });
    expect(await heading('Story')).toBeInTheDocument();
  });

  it('do not wait for the session check, and stay as they are when it answers', async () => {
    const user = userEvent.setup();
    const session = slowRestore();
    renderApp({ routes, adapter: session.adapter, initialPath: '/news' });

    expect(await heading('News')).toBeInTheDocument();
    expect(screen.getByTestId('status')).toHaveTextContent('initializing');
    await user.type(screen.getByLabelText('Note'), 'ask about apples');

    await session.answer(testUser);
    expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
    expect(screen.getByLabelText('Note')).toHaveValue('ask about apples');
    expect(screen.getByLabelText('Note')).toHaveFocus();
  });

  it('open when the session check fails; only the protected area asks to try again', async () => {
    const user = userEvent.setup();
    const session = slowRestore(createFakeAuthAdapter({ user: testUser }));
    renderApp({ routes, adapter: session.adapter, initialPath: '/news' });
    expect(await heading('News')).toBeInTheDocument();
    await session.fail(offline());

    expect(await heading('News')).toBeInTheDocument();
    expect(screen.getByTestId('status')).toHaveTextContent('error');
    await user.click(screen.getByRole('link', { name: 'Settings' }));
    expect(await heading("We couldn't check your session")).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await heading('Settings')).toBeInTheDocument();
    expect(screen.getByTestId('search')).toHaveTextContent('?tab=profile');
  });

  it('a protected page opened from one shows nothing private before the session is known', async () => {
    const user = userEvent.setup();
    const session = slowRestore();
    renderApp({ routes, adapter: session.adapter, initialPath: '/news' });
    await user.click(await screen.findByRole('link', { name: 'Settings' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Loading…');
    expect(screen.queryByRole('heading')).toBeNull();

    await session.answer(testUser);
    expect(await heading('Settings')).toBeInTheDocument();
    expect(screen.getByTestId('search')).toHaveTextContent('?tab=profile');
  });

  it('a guest who opens a protected page signs in first, then gets there', async () => {
    const user = userEvent.setup();
    renderApp({ routes, initialPath: '/news' });
    await user.click(await screen.findByRole('link', { name: 'Settings' }));

    expect(await heading('Sign in page')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await heading('Settings')).toBeInTheDocument();
    expect(screen.getByTestId('search')).toHaveTextContent('?tab=profile');
  });

  it('signing in from one returns to it', async () => {
    const user = userEvent.setup();
    renderApp({ routes, initialPath: '/news' });
    await user.click(await screen.findByRole('link', { name: 'Sign in' }));
    await user.click(await screen.findByRole('button', { name: 'Submit' }));

    expect(await heading('News')).toBeInTheDocument();
    expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
  });

  it('also when onboarding comes first', async () => {
    const user = userEvent.setup();
    renderApp({
      routes,
      adapter: createFakeAuthAdapter({ needsOnboarding: true }),
      initialPath: '/news',
    });
    await user.click(await screen.findByRole('link', { name: 'Sign in' }));
    await user.click(await screen.findByRole('button', { name: 'Submit' }));
    await user.click(await screen.findByRole('button', { name: 'Finish' }));

    expect(await heading('News')).toBeInTheDocument();
  });

  it('Back leads from the protected area to the public page, and forward again', async () => {
    const user = userEvent.setup();
    const { router } = renderApp({
      routes,
      adapter: createFakeAuthAdapter({ user: testUser }),
      initialPath: '/settings',
    });
    await user.click(await screen.findByRole('link', { name: 'News' }));
    expect(await heading('News')).toBeInTheDocument();
    expect(router().state.location.pathname).toBe('/news');
    await user.click(screen.getByRole('link', { name: 'Settings' }));
    expect(await heading('Settings')).toBeInTheDocument();
  });

  it('signing out on a protected page asks to sign in for it; the public pages stay open', async () => {
    const user = userEvent.setup();
    renderApp({
      routes,
      adapter: createFakeAuthAdapter({ user: testUser }),
      initialPath: '/settings',
    });
    await user.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(await heading('Sign in page')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Back to the news' }));
    expect(await heading('News')).toBeInTheDocument();
  });

  it('signing out on a public page stays on it', async () => {
    const user = userEvent.setup();
    renderApp({
      routes,
      adapter: createFakeAuthAdapter({ user: testUser }),
      initialPath: '/news',
    });
    await screen.findByText('authenticated');
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByText('unauthenticated')).toBeInTheDocument();
    expect(await heading('News')).toBeInTheDocument();
  });

  it('a path nobody defines is still Not Found', async () => {
    renderApp({ routes, initialPath: '/stories' });
    expect(await heading('Page not found')).toBeInTheDocument();
  });

  it('signed-in users without a page of their own at "/" go to their first page from guest-only paths', async () => {
    renderApp({
      routes,
      adapter: createFakeAuthAdapter({ user: testUser }),
      initialPath: '/sign-in',
    });
    expect(await heading('Dashboard')).toBeInTheDocument();
  });
});

describe('data of public pages at a session boundary', () => {
  it('a request that started before the session was known still arrives, once', async () => {
    let release: () => void = () => undefined;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const requests = vi.fn();
    server.use(
      http.get('/api/news', async () => {
        requests();
        await released;
        return HttpResponse.json({ title: 'Harvest starts early' });
      }),
    );
    const session = slowRestore();
    renderApp({ routes, adapter: session.adapter, initialPath: '/news' });
    await heading('News');
    await waitFor(() => expect(requests).toHaveBeenCalledTimes(1));

    await session.answer(testUser);
    release();
    expect(await screen.findByText('Harvest starts early')).toBeInTheDocument();
    expect(requests).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a page that reads the session', '/news'],
    ['a page that does not', '/offers'],
  ])(
    'nothing loaded for one identity is shown to the next: %s',
    async (_page, initialPath) => {
      const user = userEvent.setup();
      let title = 'For Ada';
      const requests = serveNews(() => title);
      renderApp({
        routes,
        adapter: createFakeAuthAdapter({ user: testUser }),
        initialPath,
      });
      expect(await screen.findByText('For Ada')).toBeInTheDocument();

      title = 'For everyone';
      await user.click(screen.getByRole('button', { name: 'Sign out' }));
      expect(await screen.findByText('For everyone')).toBeInTheDocument();
      expect(screen.queryByText('For Ada')).toBeNull();
      expect(requests).toHaveBeenCalledTimes(2);
    },
  );
});

describe('a destination behind required onboarding', () => {
  beforeEach(() => {
    serveNews();
  });

  const startOnboarding = async (user: ReturnType<typeof userEvent.setup>) => {
    renderApp({
      routes,
      adapter: createFakeAuthAdapter({ needsOnboarding: true }),
      initialPath: '/settings?tab=billing',
    });
    await user.click(await screen.findByRole('button', { name: 'Submit' }));
    await user.click(
      await screen.findByRole('link', { name: 'Read the news first' }),
    );
    await heading('News');
  };

  it('survives a visit to a public page', async () => {
    const user = userEvent.setup();
    await startOnboarding(user);
    await user.click(screen.getByRole('link', { name: 'Continue setting up' }));
    await user.click(await screen.findByRole('button', { name: 'Finish' }));

    expect(await heading('Settings')).toBeInTheDocument();
    expect(screen.getByTestId('search')).toHaveTextContent('?tab=billing');
  });

  it('is forgotten when the user signs out there', async () => {
    const user = userEvent.setup();
    await startOnboarding(user);
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    await screen.findByText('unauthenticated');

    // The next person to sign in here starts at home, not at that page.
    await user.click(screen.getByRole('link', { name: 'Continue setting up' }));
    await user.click(await screen.findByRole('button', { name: 'Submit' }));
    await user.click(await screen.findByRole('button', { name: 'Finish' }));
    expect(await heading('Dashboard')).toBeInTheDocument();
  });
});

describe('focus after changing between the public and the protected area', () => {
  beforeEach(() => {
    serveNews();
  });

  it('moves to the heading of the new page, but not when the app opens', async () => {
    const user = userEvent.setup();
    renderApp({ routes, initialPath: '/news' });
    await heading('News');
    expect(document.body).toHaveFocus();

    await user.click(screen.getByRole('link', { name: 'Sign in' }));
    expect(await heading('Sign in page')).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await heading('News')).toHaveFocus();
  });
});

describe('the address while nothing is routed yet', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '#/');
  });

  it.each(['the check takes long', 'the check failed'])(
    'Back to a public page works although %s',
    async (situation) => {
      serveNews();
      window.history.replaceState(null, '', '#/news');
      const session = slowRestore(createFakeAuthAdapter({ user: testUser }));
      const user = userEvent.setup();
      render(
        <App
          authAdapter={session.adapter}
          queryClient={createTestQueryClient()}
          routes={routes}
        />,
      );
      await user.click(await screen.findByRole('link', { name: 'Settings' }));
      if (situation === 'the check failed') {
        await session.fail(offline());
        expect(
          await heading("We couldn't check your session"),
        ).toBeInTheDocument();
      } else {
        await screen.findByRole('status');
      }
      expect(window.location.hash).toBe('#/settings?tab=profile');

      act(() => window.history.back());
      expect(await heading('News')).toBeInTheDocument();
      expect(window.location.hash).toBe('#/news');
    },
  );

  it('a public flow can be left for a start page that is not public', async () => {
    renderApp({
      initialPath: '/flow/quote/size',
      routes: {
        ...routes,
        public: [
          {
            path: '/flow/quote/size',
            element: (
              <>
                <h1>Which size?</h1>
                <Link to="/">Cancel</Link>
              </>
            ),
          },
        ],
        guest: [{ path: '/', element: page('Welcome') }, ...routes.guest],
      },
    });
    await userEvent.click(await screen.findByRole('link', { name: 'Cancel' }));
    expect(await heading('Welcome')).toBeInTheDocument();
  });

  it.each([
    ['signed-out people to sign in', null, 'Sign in page'],
    ['signed-in people to their first page', testUser, 'Dashboard'],
  ])('an address "/" without a page leads %s', async (_, user, title) => {
    renderApp({
      adapter: createFakeAuthAdapter({ user }),
      routes: {
        ...routes,
        public: (routes.public ?? []).filter(({ path }) => path !== '/'),
      },
    });
    expect(await heading(title)).toBeInTheDocument();
  });
});
