import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { Flex } from 'components/Flex';
import { Text } from 'components/Text';

import { Icon, ICON_NAMES } from './index';

const meta = {
  title: 'Components/Icon',
  component: Icon,
  args: { name: 'search' },
} satisfies Meta<typeof Icon>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Every icon with its name; sized and colored by the text around it. */
export const All: Story = {
  render: () => (
    <Flex direction="row" flexWrap="wrap" gap="lg">
      {ICON_NAMES.map((name) => (
        <Flex key={name} direction="row" alignItems="center" gap="xs">
          <Icon name={name} />
          <Text as="span" variant="captionMd">
            {name}
          </Text>
        </Flex>
      ))}
    </Flex>
  ),
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('chevronDown')).toBeVisible();
    // Decorative: nothing for a screen reader to announce.
    for (const svg of canvasElement.querySelectorAll('svg')) {
      await expect(svg).toHaveAttribute('aria-hidden', 'true');
    }
  },
};
