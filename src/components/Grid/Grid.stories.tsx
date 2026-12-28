import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { Box } from 'components/Box';
import { Container } from 'components/Container';
import { Text } from 'components/Text';

import { Grid } from './index';

const NAMES = ['One', 'Two', 'Three', 'Four with a much longer text'];

const meta = {
  title: 'Components/Grid',
  component: Grid,
  render: (args) => (
    <Container width="wide">
      <Grid {...args} as="ul">
        {NAMES.map((name) => (
          <li key={name}>
            <Box>
              <Text>{name}</Text>
            </Box>
          </li>
        ))}
      </Grid>
    </Container>
  ),
} satisfies Meta<typeof Grid>;
export default meta;
type Story = StoryObj<typeof meta>;

/** How many items share the first row. */
const columnsOf = (items: HTMLElement[]) => {
  const [first] = items;
  const top = first?.getBoundingClientRect().top;
  return items.filter((item) => item.getBoundingClientRect().top === top)
    .length;
};

export const Wide: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvas }) => {
    await expect(columnsOf(canvas.getAllByRole('listitem'))).toBeGreaterThan(2);
  },
};

export const Narrow: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvas }) => {
    await expect(columnsOf(canvas.getAllByRole('listitem'))).toBe(1);
  },
};
