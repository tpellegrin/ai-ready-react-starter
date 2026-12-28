/** @vitest-environment jsdom */
import { act, render, screen, waitFor } from '@testing-library/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { NavigationProvider, useNavigation } from './index';

/** A page whose button goes with what it did, and what `after` adds then. */
const Page = ({ after }: { after?: ReactNode }) => {
  const [isDone, setIsDone] = useState(false);
  const { registerNavigationCommit } = useNavigation();
  return (
    <>
      <main>
        <h1>Orders</h1>
        {isDone ? (after ?? <p>Loaded</p>) : <button>Try again</button>}
      </main>
      <button onClick={() => setIsDone(true)}>finish</button>
      <button
        onClick={() => {
          registerNavigationCommit('next');
          setIsDone(true);
        }}
      >
        next page
      </button>
    </>
  );
};
const show = (after?: ReactNode) =>
  render(
    <NavigationProvider>
      <Page after={after} />
    </NavigationProvider>,
  );
const aMoment = () =>
  act(() => new Promise((resolve) => setTimeout(resolve, 20)));
/** Clicks without moving the focus, as an answer from the server would. */
const happen = async (name: string) => {
  const button = screen.getByRole('button', { name: 'Try again' });
  act(() => screen.getByRole('button', { name }).click());
  await waitFor(() => expect(button).not.toBeInTheDocument());
};

describe('useFocusKeeper', () => {
  it('goes on at the heading when the focused control is gone', async () => {
    show();
    screen.getByRole('button', { name: 'Try again' }).focus();
    await happen('finish');

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Orders' })).toHaveFocus(),
    );
  });

  it('leaves the focus with whoever took it', async () => {
    const Details = () => {
      const ref = useRef<HTMLInputElement>(null);
      // A moment later, as dialogs do.
      useEffect(() => {
        const timer = setTimeout(() => ref.current?.focus(), 0);
        return () => clearTimeout(timer);
      }, []);
      return <input ref={ref} aria-label="Reason" />;
    };
    show(<Details />);
    screen.getByRole('button', { name: 'Try again' }).focus();
    await happen('finish');

    const reason = screen.getByRole('textbox', { name: 'Reason' });
    await waitFor(() => expect(reason).toHaveFocus());
    await aMoment();
    expect(reason).toHaveFocus();
  });

  it('does not bring back a focus that people gave up', async () => {
    show();
    const button = screen.getByRole('button', { name: 'Try again' });
    button.focus();
    button.blur();
    await aMoment();
    await happen('finish');

    await aMoment();
    expect(document.body).toHaveFocus();
  });

  it('leaves the next page to its transition', async () => {
    show();
    screen.getByRole('button', { name: 'Try again' }).focus();
    await happen('next page');

    await aMoment();
    expect(document.body).toHaveFocus();
  });
});
