import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';

import { Button } from 'components/Button';
import { Text } from 'components/Text';

import { SiteHeader, SiteHeaderLink } from './index';

const meta = {
  title: 'Components/SiteHeader',
  component: SiteHeader,
  args: {
    brand: 'Product',
    label: 'Main',
    links: (
      <>
        <SiteHeaderLink to="/" end>
          Overview
        </SiteHeaderLink>
        <SiteHeaderLink to="/items">Items</SiteHeaderLink>
        <SiteHeaderLink to="/people">People</SiteHeaderLink>
      </>
    ),
    tools: (
      <Button isCompact size="small" variant="secondary" label="Sign out" />
    ),
  },
  render: (args) => (
    <div>
      <SiteHeader {...args} />
      <Text>The page starts here.</Text>
    </div>
  ),
} satisfies Meta<typeof SiteHeader>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Wide: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    const current = canvas.getByRole('link', { name: 'Overview' });
    await expect(current).toHaveAttribute('aria-current', 'page');
    await expect(
      canvas.getByRole('link', { name: 'Items' }),
    ).not.toHaveAttribute('aria-current');
    await expect(canvas.queryByRole('button', { name: 'Menu' })).toBeNull();

    // The first Tab offers a way past the header.
    await userEvent.tab();
    const skip = canvas.getByRole('button', { name: 'Skip to content' });
    await expect(skip).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('main')).toHaveFocus();
  },
};

/** On a phone the navigation waits behind a button. */
export const Narrow: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole('button', { name: 'Menu' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(canvas.queryByRole('link', { name: 'Items' })).toBeNull();

    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByRole('link', { name: 'Items' })).toBeVisible();

    await userEvent.tab();
    await userEvent.keyboard('{Escape}');
    await expect(canvas.queryByRole('link', { name: 'Items' })).toBeNull();
    await expect(toggle).toHaveFocus();

    await userEvent.click(toggle);
    await userEvent.click(canvas.getByRole('link', { name: 'Items' }));
    await waitFor(() =>
      expect(canvas.queryByRole('link', { name: 'Items' })).toBeNull(),
    );
  },
};
