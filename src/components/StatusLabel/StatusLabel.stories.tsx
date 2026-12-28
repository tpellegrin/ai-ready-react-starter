import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { Flex } from 'components/Flex';

import { StatusLabel } from './index';

const meta = {
  title: 'Components/StatusLabel',
  component: StatusLabel,
  args: { children: 'Active', tone: 'success' },
} satisfies Meta<typeof StatusLabel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    // The state is text, so it does not depend on seeing the color.
    await expect(canvas.getByText('Active')).toBeVisible();
  },
};

export const Tones: Story = {
  render: () => (
    <Flex direction="row" gap="xs" flexWrap="wrap">
      <StatusLabel>Draft</StatusLabel>
      <StatusLabel tone="info">Scheduled</StatusLabel>
      <StatusLabel tone="success">Active</StatusLabel>
      <StatusLabel tone="warning">Needs review</StatusLabel>
      <StatusLabel tone="error">Failed</StatusLabel>
    </Flex>
  ),
};
