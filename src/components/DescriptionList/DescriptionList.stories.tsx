import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { StatusLabel } from 'components/StatusLabel';

import { DescriptionList } from './index';

const meta = {
  title: 'Components/DescriptionList',
  component: DescriptionList,
  args: {
    items: [
      { label: 'Owner', value: 'Ada Lovelace' },
      {
        label: 'Status',
        value: <StatusLabel tone="success">Active</StatusLabel>,
      },
      { label: 'Updated', value: 'May 1, 2026' },
    ],
  },
} satisfies Meta<typeof DescriptionList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const [term] = canvas.getAllByRole('term');
    await expect(term).toHaveTextContent('Owner');
    const [value] = canvas.getAllByRole('definition');
    await expect(value).toHaveTextContent('Ada Lovelace');
  },
};

export const Narrow: Story = {
  args: {
    items: [
      {
        label: 'A label that is longer than the narrow column',
        value: 'reference-0000000000000000000000000000000000000000000042',
      },
    ],
  },
  render: (args) => (
    <div style={{ maxWidth: '16rem' }}>
      <DescriptionList {...args} />
    </div>
  ),
};
