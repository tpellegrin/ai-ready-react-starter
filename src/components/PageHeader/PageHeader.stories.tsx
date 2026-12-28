import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { Button } from 'components/Button';
import { StatusLabel } from 'components/StatusLabel';

import { PageHeader } from './index';

const meta = {
  title: 'Components/PageHeader',
  component: PageHeader,
  args: { title: 'Items' },
} satisfies Meta<typeof PageHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TitleOnly: Story = {};

export const Detail: Story = {
  args: {
    title: 'Alpha',
    status: <StatusLabel tone="success">Active</StatusLabel>,
    description: 'Updated yesterday by Ada',
    back: { to: '/items', label: 'Items' },
    actions: (
      <>
        <Button isCompact size="small" variant="secondary" label="Edit" />
        <Button isCompact size="small" variant="tertiary" label="Delete" />
      </>
    ),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('heading', { level: 1, name: 'Alpha' }),
    ).toBeVisible();
    // The arrow is decoration; the link is named after its destination.
    await expect(canvas.getByRole('link', { name: 'Items' })).toHaveAttribute(
      'href',
      '/items',
    );
  },
};

/** A long title wraps and the actions move below it. */
export const LongTitle: Story = {
  args: {
    ...Detail.args,
    title:
      'An item with a very long name that nobody planned for REF-2026-000000000000000000042',
  },
  render: (args) => (
    <div style={{ maxWidth: '20rem' }}>
      <PageHeader {...args} />
    </div>
  ),
};
