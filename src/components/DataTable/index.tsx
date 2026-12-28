import { Select } from 'components/Form/Select';
import { Icon } from 'components/Icon';
import { useI18n } from 'i18n/provider';

import {
  _DataTableCell,
  _DataTableCellLabel,
  _DataTableHeaderCell,
  _DataTableHiddenLabel,
  _DataTableRoot,
  _DataTableSortButton,
  _DataTableSortSelect,
  _DataTableTable,
} from './styles';
import type { DataTableSort, Props, SortDirection } from './types';

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;
const ARROW = { asc: 'arrowUp', desc: 'arrowDown' } as const;

/**
 * Records in rows and columns. Where the columns do not fit, each row becomes
 * a block of labelled values and sorting moves into a select, so nothing
 * scrolls sideways on a phone. (The table roles are explicit because browsers
 * drop them when `display` changes.)
 *
 * Presentational: the caller sorts, filters and pages the rows, and shows
 * loading, empty and error states instead of the table.
 */
export const DataTable = <TRow, TSortKey extends string = string>({
  label,
  columns,
  rows,
  getRowKey,
  sort,
  onSortChange,
  isBusy = false,
}: Props<TRow, TSortKey>) => {
  const { t } = useI18n();
  const count = {
    all: columns.length,
    spare: columns.filter((column) => column.isHiddenWhenNarrow).length,
  };
  const sortable = onSortChange
    ? columns.flatMap(({ header, sortKey, firstDirection = 'asc' }) =>
        sortKey ? [{ header, sortKey, firstDirection }] : [],
      )
    : [];

  const toggleSort = (next: {
    sortKey: TSortKey;
    firstDirection: SortDirection;
  }) => {
    const direction =
      sort?.key !== next.sortKey
        ? next.firstDirection
        : sort.direction === 'asc'
          ? 'desc'
          : 'asc';
    onSortChange?.({ key: next.sortKey, direction });
  };

  // Same choices as the column buttons, for the stacked layout.
  const sortOptions = sortable.flatMap(({ header, sortKey, firstDirection }) =>
    (firstDirection === 'asc'
      ? (['asc', 'desc'] as const)
      : (['desc', 'asc'] as const)
    ).map((direction) => ({
      sort: { key: sortKey, direction } satisfies DataTableSort<TSortKey>,
      value: `${sortKey} ${direction}`,
      label: t(`common.table.${ARIA_SORT[direction]}`, { column: header }),
    })),
  );

  return (
    <_DataTableRoot>
      {sortOptions.length ? (
        <_DataTableSortSelect $columns={count}>
          {t('common.table.sortBy')}
          <Select
            controlSize="small"
            value={sort ? `${sort.key} ${sort.direction}` : ''}
            onChange={(event) => {
              const chosen = sortOptions.find(
                ({ value }) => value === event.target.value,
              );
              if (chosen) onSortChange?.(chosen.sort);
            }}
            options={sortOptions.map(({ value, label: text }) => ({
              value,
              label: text,
            }))}
          />
        </_DataTableSortSelect>
      ) : null}
      <_DataTableTable
        role="table"
        $columns={count}
        aria-label={label}
        aria-busy={isBusy || undefined}
      >
        <thead>
          <tr role="row">
            {columns.map((column) => {
              const isSorted = !!sort && sort.key === column.sortKey;
              const { sortKey, firstDirection = 'asc' } = column;
              return (
                <_DataTableHeaderCell
                  key={column.id}
                  role="columnheader"
                  scope="col"
                  $align={column.align}
                  $columns={count}
                  $isSpare={column.isHiddenWhenNarrow}
                  aria-sort={isSorted ? ARIA_SORT[sort.direction] : undefined}
                >
                  {sortKey && onSortChange ? (
                    <_DataTableSortButton
                      onClick={() => toggleSort({ sortKey, firstDirection })}
                    >
                      {column.header}
                      <Icon name={isSorted ? ARROW[sort.direction] : 'sort'} />
                    </_DataTableSortButton>
                  ) : column.isHeaderHidden ? (
                    <_DataTableHiddenLabel>
                      {column.header}
                    </_DataTableHiddenLabel>
                  ) : (
                    column.header
                  )}
                </_DataTableHeaderCell>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={getRowKey(row)} role="row">
              {columns.map((column) => (
                <_DataTableCell
                  key={column.id}
                  as={column.isRowHeader ? 'th' : 'td'}
                  role={column.isRowHeader ? 'rowheader' : 'cell'}
                  scope={column.isRowHeader ? 'row' : undefined}
                  $align={column.align}
                  $isBesideTitle={column.isHeaderHidden}
                  $isOneLine={column.isOneLine}
                  $columns={count}
                  $isSpare={column.isHiddenWhenNarrow}
                >
                  {column.isRowHeader || column.isHeaderHidden ? null : (
                    <_DataTableCellLabel $columns={count}>
                      {column.header}
                    </_DataTableCellLabel>
                  )}
                  {column.cell(row)}
                </_DataTableCell>
              ))}
            </tr>
          ))}
        </tbody>
      </_DataTableTable>
    </_DataTableRoot>
  );
};

export type { DataTableColumn, DataTableSort, SortDirection } from './types';
