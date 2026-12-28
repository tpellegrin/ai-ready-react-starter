import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { OutdatedNotice } from './index';

const meta = {
  title: 'Components/OutdatedNotice',
  component: OutdatedNotice,
  args: { reason: "We couldn't reach the server.", onRefresh: fn() },
} satisfies Meta<typeof OutdatedNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    // Polite: the data on screen is still useful.
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'This may be out of date',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Refresh' }));
    await expect(args.onRefresh).toHaveBeenCalledTimes(1);
  },
};

export const Refreshing: Story = {
  args: { isRefreshing: true },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Refresh' }));
    await expect(args.onRefresh).not.toHaveBeenCalled();
  },
};

/** Longer texts, as in many languages. */
export const PseudoLocale: Story = { globals: { locale: 'pseudo' } };
