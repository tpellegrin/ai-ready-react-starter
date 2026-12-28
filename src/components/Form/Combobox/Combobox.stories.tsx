import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useState } from 'react';
import { expect, screen, waitFor, within } from 'storybook/test';

import { Button } from 'components/Button';
import { Dialog } from 'components/Dialog';
import { Field } from 'components/Form/Field';

import { Combobox } from './index';

type City = { id: string; name: string; region: string };

const CITIES: City[] = [
  ['Porto', 'Norte'],
  ['Porto Alegre', 'Rio Grande do Sul'],
  ['Porto Velho', 'Rondônia'],
  ['Portland', 'Oregon'],
  ['Portsmouth', 'Hampshire'],
  ['Lisbon', 'Lisboa'],
  ['London', 'Greater London'],
  ['Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogoch', 'Anglesey'],
].map(([name = '', region = '']) => ({ id: name, name, region }));

type Server = { delayMs: number; pageSize: number; failures: number };

/**
 * The caller's part, usually a query of a feature: find options for a term.
 * Here a pretend server that is slow, and can fail.
 */
const useCities = ({ delayMs, pageSize, failures }: Server) => {
  const [term, setTerm] = useState<string | null>(null);
  const [failuresLeft, setFailuresLeft] = useState(failures);
  const [answer, setAnswer] = useState<{ term: string; cities: City[] }>();
  const [failedTerm, setFailedTerm] = useState<string | null>(null);

  const isLoading =
    term !== null && answer?.term !== term && failedTerm !== term;
  useEffect(() => {
    if (!isLoading) return undefined;
    const timer = window.setTimeout(() => {
      if (failuresLeft > 0) {
        setFailuresLeft(failuresLeft - 1);
        setFailedTerm(term);
        return;
      }
      setAnswer({
        term,
        cities: CITIES.filter(({ name }) =>
          name.toLowerCase().includes(term.toLowerCase()),
        ),
      });
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [term, isLoading, failuresLeft, delayMs]);

  return {
    options: answer?.cities.slice(0, pageSize) ?? [],
    hasMore: (answer?.cities.length ?? 0) > pageSize,
    isLoading,
    error:
      failedTerm !== null && failedTerm === term
        ? 'The list did not load.'
        : undefined,
    onRetry: () => setFailedTerm(null),
    onSearch: setTerm,
  };
};

type ExampleProps = Server & {
  initial?: City | null;
  disabled?: boolean;
  fieldError?: string;
};
const Example = ({
  initial = null,
  disabled = false,
  fieldError,
  ...server
}: ExampleProps) => {
  const [city, setCity] = useState<City | null>(initial);
  const cities = useCities(server);
  return (
    <div style={{ maxWidth: '24rem', minHeight: '22rem' }}>
      <Field label="City" description="Where it is sent." error={fieldError}>
        {(control) => (
          <Combobox
            {...control}
            {...cities}
            value={city}
            onChange={setCity}
            getKey={({ id }) => id}
            getLabel={({ name }) => name}
            renderOption={({ name, region }) => (
              <>
                {name}
                <br />
                <small>{region}</small>
              </>
            )}
            delayMs={50}
            disabled={disabled}
          />
        )}
      </Field>
      <p>Chosen: {city?.name ?? 'nothing'}</p>
    </div>
  );
};

const meta = {
  title: 'Components/Form/Combobox',
  component: Example,
  args: { delayMs: 30, pageSize: 20, failures: 0 },
} satisfies Meta<typeof Example>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Type, wait for the best match, press Enter. */
export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole('combobox', { name: 'City' });
    await expect(field).toHaveAccessibleDescription('Where it is sent.');
    await userEvent.type(field, 'porto v');
    const option = await canvas.findByRole('option', { name: /Porto Velho/ });
    await waitFor(() =>
      expect(field).toHaveAttribute('aria-activedescendant', option.id),
    );
    await expect(canvas.getAllByRole('option')).toHaveLength(1);
    await userEvent.keyboard('{Enter}');
    await expect(field).toHaveValue('Porto Velho');
    await expect(canvas.getByText('Chosen: Porto Velho')).toBeVisible();
    await expect(field).toHaveAttribute('aria-expanded', 'false');
    await expect(field).toHaveFocus();

    // Reading on without choosing changes nothing.
    await userEvent.click(field);
    await canvas.findAllByRole('option');
    await userEvent.keyboard('lon{Escape}');
    await expect(field).toHaveValue('Porto Velho');

    // No text, no choice.
    await userEvent.clear(field);
    await expect(canvas.getByText('Chosen: nothing')).toBeVisible();
    await userEvent.tab();
    await expect(field).toHaveValue('');
  },
};

/** The list open, with the chosen option marked and a very long name. */
export const Open: Story = {
  args: { initial: CITIES[1] ?? null },
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole('combobox', { name: 'City' });
    await userEvent.click(field);
    await expect(await canvas.findAllByRole('option')).toHaveLength(
      CITIES.length,
    );
    await expect(canvas.getByRole('listbox', { name: 'City' })).toBeVisible();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect(field).toHaveAttribute('aria-activedescendant');
  },
};

/** Only the first matches are loaded: the list asks to keep typing. */
export const ManyMatches: Story = {
  args: { pageSize: 3 },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole('combobox'), 'port');
    await expect(
      await canvas.findByText(
        'There are more matches. Keep typing to find them.',
      ),
    ).toBeVisible();
    await expect(canvas.getAllByRole('option')).toHaveLength(3);
  },
};

export const NoMatches: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole('combobox'), 'xyz');
    await waitFor(() =>
      expect(canvas.getByRole('status')).toHaveTextContent('No matches'),
    );
  },
};

export const Loading: Story = {
  args: { delayMs: 60_000 },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox'));
    await expect(canvas.getByRole('status')).toHaveTextContent('Loading…');
  },
};

/** A failed load: "Try again", or Enter for who cannot reach the button. */
export const LoadFailure: Story = {
  args: { failures: 2 },
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole('combobox');
    await userEvent.click(field);
    const retry = await canvas.findByRole('button', { name: 'Try again' });
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'The list did not load. Press Enter to try again.',
    );
    await userEvent.click(retry);
    await waitFor(() =>
      expect(canvas.getByRole('status')).toHaveTextContent('Loading…'),
    );
    await canvas.findByRole('button', { name: 'Try again' });
    await expect(field).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(await canvas.findAllByRole('option')).toHaveLength(
      CITIES.length,
    );
  },
};

export const Invalid: Story = {
  args: { fieldError: 'Choose a city.' },
  play: async ({ canvas }) => {
    const field = canvas.getByRole('combobox', { name: 'City' });
    await expect(field).toBeInvalid();
    await expect(field).toHaveAccessibleDescription(
      'Where it is sent. Choose a city.',
    );
  },
};

export const Disabled: Story = {
  args: { disabled: true, initial: CITIES[5] ?? null },
  play: async ({ canvas }) => {
    const field = canvas.getByRole('combobox', { name: 'City' });
    await expect(field).toBeDisabled();
    await expect(field).toHaveValue('Lisbon');
  },
};

const InDialogExample = (props: ExampleProps) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button isCompact label="Edit address" onClick={() => setIsOpen(true)} />
      <Dialog open={isOpen} onOpenChange={setIsOpen} title="Address">
        <Example {...props} />
      </Dialog>
    </>
  );
};

/** Escape closes the list first, and only then the dialog around it. */
export const InDialog: Story = {
  render: (args) => <InDialogExample {...args} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Edit address' }));
    const dialog = within(await screen.findByRole('dialog'));
    await userEvent.type(dialog.getByRole('combobox'), 'lis');
    await dialog.findByRole('option', { name: /Lisbon/ });
    await userEvent.keyboard('{Escape}');
    await expect(screen.getByRole('dialog')).toBeVisible();
    await expect(dialog.queryByRole('option')).toBeNull();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  },
};
