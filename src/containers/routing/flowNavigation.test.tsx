/** @vitest-environment jsdom */
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

import { Button } from 'components/Button';
import { LayoutFooter } from 'containers/Layouts/common/LayoutFooter';
import { FlowLayout } from 'containers/Layouts/FlowLayout';
import { ProgressBarProvider } from 'globals/context/ProgressBar';
import { useFlowNav } from 'hooks/useFlowNav';
import { useFlowProgressFromPaths } from 'hooks/useFlowProgress';
import { settleTransitions } from 'test/timers';
import { renderWithProviders } from 'test/utils';

import { buildRouteObjects } from './buildRouteObjects';

window.HTMLElement.prototype.scrollTo = vi.fn();

vi.mock('globals/paths', () => ({
  paths: { index: '/' },
  flowPaths: {
    order: {
      size: '/flow/order/size',
      color: '/flow/order/color',
      review: '/flow/order/review',
    },
  },
}));

/** A step as `pnpm gen flow` writes it. */
const step = (title: string) =>
  function Step() {
    const { goNext, goBack } = useFlowNav();
    const { percentage, position, total } = useFlowProgressFromPaths();
    return (
      <FlowLayout
        header={{
          title: `Step ${position} of ${total}`,
          progress: percentage,
          prevButton: { onClick: () => goBack() },
        }}
        footer={
          <LayoutFooter>
            <Button label="Continue" onClick={() => goNext()} />
          </LayoutFooter>
        }
      >
        <h1>{title}</h1>
      </FlowLayout>
    );
  };

const open = (path: string) => {
  const router = createMemoryRouter(
    buildRouteObjects(
      [
        { path: '/flow/order/size', Component: step('Which size?') },
        { path: '/flow/order/color', Component: step('Which color?') },
        { path: '/flow/order/review', Component: step('All good?') },
      ],
      null,
    ),
    { initialEntries: [path] },
  );
  renderWithProviders(
    <ProgressBarProvider>
      <RouterProvider router={router} />
    </ProgressBarProvider>,
  );
  return router;
};

const heading = (name: string) =>
  screen.findByRole('heading', { level: 1, name });
const progress = () =>
  Number(screen.getByRole('progressbar').getAttribute('aria-valuenow'));

describe('a flow in the router', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

  it('leads forward and back, and says how far along people are', async () => {
    open('/flow/order/size');
    expect(await heading('Which size?')).toBeVisible();
    expect(screen.getByText('Step 1 of 3')).toBeVisible();
    const atStart = progress();

    await user().click(screen.getByRole('button', { name: 'Continue' }));
    expect(await heading('Which color?')).toBeVisible();
    await settleTransitions();
    expect(screen.getByText('Step 2 of 3')).toBeVisible();
    expect(progress()).toBeGreaterThan(atStart);
    // The keyboard is in the new step, which is the only one left.
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(document.activeElement).not.toBe(document.body);

    await user().click(screen.getByRole('button', { name: 'Go back' }));
    expect(await heading('Which size?')).toBeVisible();
    await settleTransitions();
    expect(progress()).toBe(atStart);
  });

  it('moves one step for an impatient double click', async () => {
    const router = open('/flow/order/size');
    await heading('Which size?');
    const next = screen.getByRole('button', { name: 'Continue' });
    act(() => {
      next.click();
      next.click();
    });
    expect(await heading('Which color?')).toBeVisible();
    await settleTransitions();
    expect(router.state.location.pathname).toBe('/flow/order/color');
  });

  it('opens in the middle, and stays on the last step', async () => {
    const router = open('/flow/order/review');
    expect(await heading('All good?')).toBeVisible();
    expect(screen.getByText('Step 3 of 3')).toBeVisible();
    await user().click(screen.getByRole('button', { name: 'Continue' }));
    await settleTransitions();
    expect(router.state.location.pathname).toBe('/flow/order/review');
  });
});
