/** @vitest-environment jsdom */
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { Dialog } from 'components/Dialog';
import { PageTitle } from 'components/PageTitle';
import { appConfig } from 'config';
import { useScrollOwner } from 'globals/context/NavigationContext';
import type { RouteType } from 'globals/types';
import { renderApp } from 'test/app';

window.HTMLElement.prototype.scrollTo = vi.fn();

const SecondPage = () => {
  const navigate = useNavigate();
  return (
    <main>
      <h1>Second page</h1>
      <button
        type="button"
        onClick={() => {
          navigate(-1);
        }}
      >
        Back
      </button>
    </main>
  );
};

const pages: RouteType[] = [
  {
    path: '/',
    element: (
      <main>
        <PageTitle>First</PageTitle>
        <h1>First page</h1>
        <Link to="/second">Next</Link>
      </main>
    ),
  },
  { path: '/second', element: <SecondPage /> },
];

describe('AnimatedOutlet', () => {
  it('hides the exiting page from assistive technology while it fades out', async () => {
    const user = userEvent.setup();
    renderApp({ pages });
    await user.click(await screen.findByRole('link', { name: 'Next' }));

    // Both pages are in the DOM during the fade, but only one is exposed.
    const exiting = screen
      .getByText('First page')
      .closest('[data-testid="animated-outlet-container"]');
    expect(exiting).toHaveAttribute('inert');
    expect(exiting).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Second page' })).toBeVisible();

    await waitFor(() => expect(screen.queryByText('First page')).toBeNull());
  });

  it('keeps the page behind an open dialog away from assistive technology', async () => {
    renderApp({
      pages: [
        {
          path: '/',
          element: (
            <main>
              <h1>First page</h1>
              <Dialog open onOpenChange={vi.fn()} title="Edit">
                <p>Fields</p>
              </Dialog>
            </main>
          ),
        },
      ],
    });
    expect(await screen.findByRole('dialog', { name: 'Edit' })).toBeVisible();
    // Radix never hides live regions: one around the pages kept all of the
    // page within reach.
    expect(screen.getByText('First page')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'First page' })).toBeNull();
  });

  it('moves focus to the new page heading, and does not announce every later change', async () => {
    const user = userEvent.setup();
    renderApp({ pages });
    const link = await screen.findByRole('link', { name: 'Next' });
    // Nothing takes focus on the first load.
    expect(document.body).toHaveFocus();
    await user.click(link);

    const heading = screen.getByRole('heading', { name: 'Second page' });
    expect(heading).toHaveFocus();
    // A live region around the page would read out each list update.
    expect(heading.closest('[aria-live]')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(
      await screen.findByRole('heading', { name: 'First page' }),
    ).toHaveFocus();
  });

  it('exposes a page again when it re-enters before its exit finished', async () => {
    const user = userEvent.setup();
    renderApp({ pages });
    await user.click(await screen.findByRole('link', { name: 'Next' }));
    // Back while the first page is still fading out reuses its node.
    await user.click(screen.getByRole('button', { name: 'Back' }));

    const first = await screen.findByRole('heading', { name: 'First page' });
    const container = first.closest(
      '[data-testid="animated-outlet-container"]',
    );
    expect(container).not.toHaveAttribute('inert');
    expect(container).not.toHaveAttribute('aria-hidden');
  });

  it('names the document after the page, also when returning during the fade', async () => {
    const user = userEvent.setup();
    renderApp({ pages });
    const first = `First · ${appConfig.appName}`;
    await user.click(await screen.findByRole('link', { name: 'Next' }));
    // The second page brings no name of its own.
    expect(document.title).toBe(appConfig.appName);

    // The first page is still there, on its way out.
    expect(screen.getByText('First page')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(document.title).toBe(first);
    await waitFor(() => expect(screen.queryByText('Second page')).toBeNull());
    expect(document.title).toBe(first);
  });

  it.each([
    // Positions outlive a test: each has its own.
    ['a layout that scrolls', 'shell', 40],
    ['nothing that scrolls', 'page', 60],
  ])('with %s, Back returns to where the page was', async (_, owner, start) => {
    const Layout = ({ children }: { children: ReactNode }) => {
      const ref = useScrollOwner<HTMLDivElement>();
      return (
        <div ref={ref} data-app-scroller="shell">
          {children}
        </div>
      );
    };
    const Page = ({ name, to }: { name: string; to: string }) => {
      const content = (
        <main>
          <h1>{name}</h1>
          <Link to={to}>Next</Link>
        </main>
      );
      return owner === 'shell' ? <Layout>{content}</Layout> : content;
    };
    const scrollerOf = async (name: string) => {
      const heading = await screen.findByRole('heading', { name });
      const scroller = heading.closest('[data-app-scroller]');
      expect(scroller).toHaveAttribute('data-app-scroller', owner);
      return scroller as HTMLElement;
    };
    // jsdom has no layout: let scrollTo move the position it is told.
    const scrollTo = vi
      .spyOn(window.HTMLElement.prototype, 'scrollTo')
      .mockImplementation(function (this: HTMLElement, options?: unknown) {
        this.scrollTop = (options as { top: number }).top;
      });
    const { router } = renderApp({
      pages: [
        { path: '/record', element: <Page name="Record" to="/list" /> },
        { path: '/list', element: <Page name="List" to="/record" /> },
      ],
      initialPath: '/list',
    });
    (await scrollerOf('List')).scrollTop = start;
    await act(() => router().navigate('/record'));
    const record = await scrollerOf('Record');
    expect(record.scrollTop).toBe(0);
    record.scrollTop = 640;

    await act(() => router().navigate('/list'));
    expect((await scrollerOf('List')).scrollTop).toBe(0);
    await act(() => router().navigate(-1));
    await waitFor(async () =>
      expect((await scrollerOf('Record')).scrollTop).toBe(640),
    );
    await act(() => router().navigate(-1));
    await waitFor(async () =>
      expect((await scrollerOf('List')).scrollTop).toBe(start),
    );
    scrollTo.mockRestore();
  });
});
