import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';

import { Text } from 'components/Text';

import { Disclosure } from './index';

const meta = {
  title: 'Components/Disclosure',
  component: Disclosure,
  args: {
    summary: 'How long does it take?',
    children: <Text>Two to three working days.</Text>,
  },
} satisfies Meta<typeof Disclosure>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {
  play: async ({ canvas, userEvent }) => {
    const answer = canvas.getByText('Two to three working days.');
    await expect(answer).not.toBeVisible();
    await userEvent.click(canvas.getByText('How long does it take?'));
    await expect(answer).toBeVisible();
  },
};

/** The same name: one open at a time. */
export const Group: Story = {
  render: () => (
    <div>
      <Disclosure name="faq" summary="First question" defaultOpen>
        <Text>First answer</Text>
      </Disclosure>
      <Disclosure
        name="faq"
        summary="A second question that is long enough to need more than one line on a small screen, and maybe a third"
      >
        <Text>Second answer</Text>
      </Disclosure>
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText('First answer')).toBeVisible();
    await userEvent.click(canvas.getByText(/^A second question/));
    await expect(canvas.getByText('Second answer')).toBeVisible();
    await waitFor(() =>
      expect(canvas.getByText('First answer')).not.toBeVisible(),
    );
  },
};
