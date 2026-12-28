import { css, styled } from 'styled-components';

import { ButtonBase } from 'components/ButtonBase';
import { srOnly } from 'styles/mixins';
import { typography } from 'styles/themes/typography';

/** How many columns the table has, and how many it can do without. */
export type ColumnCount = { all: number; spare: number };

/**
 * The table decides by its own width, not the screen's: it also stacks in a
 * narrow panel on a wide screen. Stacked is the default; with about 7rem per
 * column it becomes a table, first without the columns it can spare.
 */
const from = (columns: number) =>
  `@container (min-width: ${Math.max(40, columns * 7)}rem)`;
const asTable = ({ $columns }: { $columns: ColumnCount }) =>
  from($columns.all - $columns.spare);
const withSpares = ({ $columns }: { $columns: ColumnCount }) =>
  from($columns.all);

export const _DataTableRoot = styled.div`
  container-type: inline-size;
  width: 100%;
`;

/** The label, and the select at the end of the line or, if too wide, below. */
export const _DataTableSortSelect = styled.label<{ $columns: ColumnCount }>`
  ${typography.captionMd}

  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => `${theme.spacers.xs} ${theme.spacers.sm}`};
  align-items: center;
  justify-content: space-between;
  margin-bottom: ${({ theme }) => theme.spacers.sm};
  color: ${({ theme }) => theme.colors.text.secondary};
  white-space: nowrap;

  /* The select, as wide as its longest option. */
  > * {
    flex: 0 1 max-content;
    min-width: 0;
    max-width: 100%;
  }

  ${asTable} {
    display: none;
  }
`;

export const _DataTableTable = styled.table<{ $columns: ColumnCount }>`
  ${typography.bodyMd}

  display: block;
  width: 100%;
  border-collapse: collapse;

  &[aria-busy='true'] tbody {
    opacity: 0.6;
  }

  thead {
    display: none;
  }

  tbody {
    display: block;
  }

  /* The row's title with its actions beside it, then a line per value. */
  tbody tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: ${({ theme }) => theme.spacers.xxs} ${({ theme }) => theme.spacers.sm};
    align-items: center;
    padding: ${({ theme }) => theme.spacers.sm} 0;
    border-top: 0.0625rem solid ${({ theme }) => theme.colors.border.default};
  }

  tbody tr:last-child {
    border-bottom: 0.0625rem solid ${({ theme }) => theme.colors.border.default};
  }

  ${asTable} {
    display: table;

    thead {
      display: table-header-group;
    }

    tbody {
      display: table-row-group;
    }

    tbody tr {
      display: table-row;
    }
  }
`;

export const _DataTableHeaderCell = styled.th<{
  $align?: 'start' | 'end' | undefined;
  $columns: ColumnCount;
  $isSpare?: boolean | undefined;
}>`
  ${typography.captionMdBold}

  padding: ${({ theme }) => theme.spacers.xs} ${({ theme }) =>
    theme.spacers.sm};
  color: ${({ theme }) => theme.colors.text.secondary};
  text-align: ${({ $align = 'start' }) => $align};
  vertical-align: middle;
  white-space: nowrap;

  &:first-child {
    padding-inline-start: 0;
  }

  &:last-child {
    padding-inline-end: 0;
  }

  ${({ $isSpare }) =>
    $isSpare &&
    css<{ $columns: ColumnCount }>`
      display: none;

      ${withSpares} {
        display: table-cell;
      }
    `}
`;

export const _DataTableSortButton = styled(ButtonBase)`
  gap: ${({ theme }) => theme.spacers.xxxs};
  align-items: center;

  /* WCAG 2.2 minimum target size (24px). */
  min-height: 1.5rem;
  border-radius: ${({ theme }) => theme.borderRadii.xs};

  &:hover {
    color: ${({ theme }) => theme.colors.text.primary};
  }

  [aria-sort] > & {
    color: ${({ theme }) => theme.colors.text.primary};
  }
`;

export const _DataTableHiddenLabel = styled.span`
  ${srOnly}
`;

export const _DataTableCell = styled.td<{
  $align?: 'start' | 'end' | undefined;
  $columns: ColumnCount;
  $isBesideTitle?: boolean | undefined;
  $isOneLine?: boolean | undefined;
  $isSpare?: boolean | undefined;
}>`
  ${({ $isBesideTitle }) =>
    $isBesideTitle
      ? css`
          grid-row: 1;
          grid-column: 2;
        `
      : css`
          grid-column: 1 / -1;
        `}

  display: ${({ $isSpare }) => ($isSpare ? 'none' : 'flex')};
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0 ${({ theme }) => theme.spacers.md};
  padding: 0;
  font-weight: inherit;
  text-align: start;
  overflow-wrap: anywhere;

  &:is(th) {
    ${typography.bodyMdBold}

    grid-row: 1;
    grid-column: 1;
  }

  /* The row's link: recognizable, and a target of at least 24px. */
  &:is(th) a {
    align-items: center;
    min-height: 1.5rem;
    color: ${({ theme }) => theme.colors.text.link};
    text-decoration: underline;
    text-decoration-thickness: 0.0625rem;
    text-underline-offset: 0.25em;
  }

  &:is(th) a:hover {
    text-decoration-thickness: 0.125rem;
  }

  ${({ $align }) =>
    $align === 'end' &&
    css`
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    `}

  ${asTable} {
    display: ${({ $isSpare }) => ($isSpare ? 'none' : 'table-cell')};

    /* Ordinary words stay whole; only what is longer than this breaks. */
    min-width: ${({ $isBesideTitle }) => ($isBesideTitle ? 'auto' : '5rem')};

    /* In a table cell a minimum: every row is easy to hit, with or without
       buttons in it, and many fit on a screen. */
    height: 2.75rem;
    padding: ${({ theme }) => theme.spacers.xxs}
      ${({ theme }) => theme.spacers.sm};
    text-align: ${({ $align = 'start' }) => $align};
    vertical-align: middle;
    ${({ $isOneLine }) => $isOneLine && 'white-space: nowrap;'}

    &:first-child {
      padding-inline-start: 0;
    }

    &:last-child {
      padding-inline-end: 0;
    }
  }

  ${({ $isSpare }) =>
    $isSpare &&
    css<{ $columns: ColumnCount }>`
      ${withSpares} {
        display: table-cell;
      }
    `}
`;

export const _DataTableCellLabel = styled.span<{ $columns: ColumnCount }>`
  ${typography.captionMd}

  color: ${({ theme }) => theme.colors.text.secondary};

  ${asTable} {
    display: none;
  }
`;
