import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';

import { renderWithProviders } from 'test/utils';

import { Button, ButtonLink } from './index';

describe('Button', () => {
  it('uses the label as its accessible name and hides decorative icons', () => {
    renderWithProviders(
      <Button label="Save" startIcon={<svg data-testid="icon" />} />,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveAttribute('type', 'button');
    expect(screen.getByTestId('icon').parentElement).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('stays focusable but inert while pending, and does not submit forms', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    renderWithProviders(
      <form onSubmit={(event) => onSubmit(event.nativeEvent as SubmitEvent)}>
        <Button
          type="submit"
          label="Save"
          pendingLabel="Saving…"
          isPending
          onClick={onClick}
        />
      </form>,
    );
    const button = screen.getByRole('button', { name: 'Saving…' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).not.toBeDisabled();

    await user.click(button);
    await user.tab();
    await user.tab({ shift: true });
    expect(button).toHaveFocus();
    expect(onClick).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('starts once when the second tap arrives before the pending state', async () => {
    const pay = vi.fn();
    let finish = () => {};
    const Payment = () => {
      const [isPending, setIsPending] = useState(false);
      finish = () => setIsPending(false);
      return (
        <Button
          label="Pay"
          isPending={isPending}
          onClick={() => {
            pay();
            // When TanStack Query tells its components, too.
            setTimeout(() => setIsPending(true), 0);
          }}
        />
      );
    };
    renderWithProviders(<Payment />);
    const button = screen.getByRole('button', { name: 'Pay' });

    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled'));
    fireEvent.click(button);
    expect(pay).toHaveBeenCalledTimes(1);

    act(() => finish());
    expect(button).not.toHaveAttribute('aria-disabled');
    fireEvent.click(button);
    expect(pay).toHaveBeenCalledTimes(2);
  });

  it('counts every tap when nothing is started', () => {
    const add = vi.fn();
    renderWithProviders(<Button label="One more" onClick={add} />);
    const button = screen.getByRole('button', { name: 'One more' });

    fireEvent.click(button);
    fireEvent.click(button);
    expect(add).toHaveBeenCalledTimes(2);
  });
});

describe('ButtonLink', () => {
  it('is a link with the label as its name, in the app or out of it', () => {
    renderWithProviders(
      <>
        <ButtonLink
          to="/plans"
          label="Compare plans"
          endIcon={<svg data-testid="icon" />}
        />
        <ButtonLink href="mailto:help@example.com" label="Write to us" />
      </>,
      { route: '/' },
    );
    expect(screen.getByRole('link', { name: 'Compare plans' })).toHaveAttribute(
      'href',
      '/plans',
    );
    expect(screen.getByTestId('icon').parentElement).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(screen.getByRole('link', { name: 'Write to us' })).toHaveAttribute(
      'href',
      'mailto:help@example.com',
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
