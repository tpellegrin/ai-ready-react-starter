import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, waitFor } from 'storybook/test';

import { Button } from 'components/Button';

import { SearchField } from './index';

const SearchableList = ({
  initial = '',
  onSearch,
}: {
  initial?: string | undefined;
  onSearch: (term: string) => void;
}) => {
  const [term, setTerm] = useState(initial);
  return (
    <div style={{ maxWidth: '20rem' }}>
      <SearchField
        label="Search items"
        value={term}
        onSearch={(next) => {
          setTerm(next);
          onSearch(next);
        }}
        delayMs={150}
      />
      <Button
        isCompact
        size="small"
        variant="tertiary"
        label="Clear filters"
        onClick={() => setTerm('')}
      />
    </div>
  );
};

const meta = {
  title: 'Components/SearchField',
  component: SearchableList,
  args: { onSearch: fn() },
} satisfies Meta<typeof SearchableList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One search per term, not per key; a trailing space survives typing. */
export const Typing: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const box = canvas.getByRole('searchbox', { name: 'Search items' });
    await userEvent.type(box, 'ink ');
    await waitFor(() => expect(args.onSearch).toHaveBeenCalledWith('ink'));
    await expect(args.onSearch).toHaveBeenCalledTimes(1);
    await expect(box).toHaveValue('ink ');
  },
};

export const EnterSearchesNow: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const box = canvas.getByRole('searchbox');
    await userEvent.type(box, 'ink{Enter}');
    await expect(args.onSearch).toHaveBeenCalledWith('ink');
    await expect(args.onSearch).toHaveBeenCalledTimes(1);
  },
};

/** The applied term can change elsewhere: Back, or "Clear filters". */
export const ClearedElsewhere: Story = {
  args: { initial: 'ink' },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('searchbox')).toHaveValue('ink');
    await userEvent.click(
      canvas.getByRole('button', { name: 'Clear filters' }),
    );
    await expect(canvas.getByRole('searchbox')).toHaveValue('');
  },
};
