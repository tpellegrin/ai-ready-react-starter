import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn } from 'storybook/test';

import { translate } from 'i18n';

import { Pagination } from './index';

const PagedList = ({
  initialPage,
  pageCount,
  onChange,
}: {
  initialPage: number;
  pageCount: number;
  onChange: (page: number) => void;
}) => {
  const [page, setPage] = useState(initialPage);
  return (
    <Pagination
      page={page}
      pageCount={pageCount}
      onPageChange={(next) => {
        setPage(next);
        onChange(next);
      }}
    />
  );
};

const meta = {
  title: 'Components/Pagination',
  component: PagedList,
  args: { initialPage: 1, pageCount: 3, onChange: fn() },
} satisfies Meta<typeof PagedList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Reaching the end by keyboard keeps focus on the button. */
export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const next = canvas.getByRole('button', { name: 'Next' });
    const previous = canvas.getByRole('button', { name: 'Previous' });
    await expect(previous).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(previous);
    await expect(args.onChange).not.toHaveBeenCalled();

    next.focus();
    await userEvent.keyboard('{Enter}{Enter}{Enter}');
    await expect(canvas.getByRole('status')).toHaveTextContent('Page 3 of 3');
    await expect(args.onChange).toHaveBeenCalledTimes(2);
    await expect(next).toHaveFocus();
    await expect(next).toHaveAttribute('aria-disabled', 'true');
  },
};

/** Longer texts, as in many languages. */
export const PseudoLocale: Story = {
  args: { initialPage: 2 },
  globals: { locale: 'pseudo' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      translate('pseudo', 'common.pagination.status', {
        page: 2,
        pages: 3,
      }),
    );
  },
};

/** One page needs no controls. */
export const SinglePage: Story = {
  args: { pageCount: 1 },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('navigation')).toBeNull();
  },
};
