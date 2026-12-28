import { useRef, useState } from 'react';

import { Button } from 'components/Button';
import { DataTable, type DataTableColumn } from 'components/DataTable';
import { EmptyState } from 'components/EmptyState';
import { ErrorState } from 'components/ErrorState';
import { Field } from 'components/Form/Field';
import { Select } from 'components/Form/Select';
import { LinkBase } from 'components/LinkBase';
import { LoadingState } from 'components/LoadingState';
import { OutdatedNotice } from 'components/OutdatedNotice';
import { Pagination } from 'components/Pagination';
import { SearchField } from 'components/SearchField';
import { formatCurrency, formatDate, formatNumber } from 'i18n';
import { useI18n } from 'i18n/provider';

import {
  canDelete,
  canEdit,
  CURRENCY,
  INVOICE_STATUS_FILTERS,
  type Invoice,
  type InvoiceCriteria,
  type InvoiceSortKey,
} from '../../model';
import { InvoiceDialogs, type InvoiceAction } from '../InvoiceDialogs';
import { InvoiceStatusLabel } from '../InvoiceStatusLabel';
import { InvoiceTotals } from '../InvoiceTotals';

import { useInvoicesCollection } from './logic';
import {
  _InvoicesCollectionActions,
  _InvoicesCollectionFilter,
  _InvoicesCollectionRoot,
  _InvoicesCollectionSearch,
  _InvoicesCollectionSummary,
  _InvoicesCollectionToolbar,
} from './styles';

type Props = {
  /** What the list shows (owned by the page, in its address). */
  criteria: InvoiceCriteria;
  /** `replace`: do not add a history entry (used while typing). */
  onCriteriaChange: (
    patch: Partial<InvoiceCriteria>,
    options?: { replace?: boolean | undefined },
  ) => void;
  /** Address of a record's page; without it, names are plain text. */
  recordHref?: ((id: string) => string) | undefined;
};

/** Invoices: search, filter, sort and page through the records. */
export const InvoicesCollection = ({
  criteria,
  onCriteriaChange,
  recordHref,
}: Props) => {
  const { t, lang } = useI18n();
  const list = useInvoicesCollection(criteria, onCriteriaChange);
  const [action, setAction] = useState<InvoiceAction | null>(null);
  // Focus goes here when the button that opened a dialog is gone.
  const createRef = useRef<HTMLButtonElement>(null);
  const createButton = (
    <Button
      ref={createRef}
      isCompact
      size="small"
      label={t('invoices.actions.create')}
      onClick={() => setAction({ type: 'create' })}
    />
  );

  const columns: DataTableColumn<Invoice, InvoiceSortKey>[] = [
    {
      id: 'number',
      header: t('invoices.fields.number'),
      isRowHeader: true,
      isOneLine: true,
      sortKey: 'number',
      firstDirection: 'desc',
      cell: ({ id, number }) =>
        recordHref ? <LinkBase to={recordHref(id)}>{number}</LinkBase> : number,
    },
    {
      id: 'customer',
      header: t('invoices.fields.customer'),
      cell: ({ customer }) => customer.name,
    },
    {
      id: 'subject',
      header: t('invoices.fields.subject'),
      isHiddenWhenNarrow: true,
      cell: ({ subject }) => subject,
    },
    {
      id: 'dueOn',
      header: t('invoices.fields.dueOn'),
      isOneLine: true,
      sortKey: 'dueOn',
      cell: ({ dueOn }) => formatDate(dueOn, { locale: lang }),
    },
    {
      id: 'status',
      header: t('invoices.fields.status'),
      cell: ({ status }) => <InvoiceStatusLabel status={status} />,
    },
    {
      id: 'amount',
      header: t('invoices.fields.amount'),
      align: 'end',
      sortKey: 'amountCents',
      firstDirection: 'desc',
      cell: ({ amountCents }) =>
        formatCurrency(amountCents / 100, { locale: lang, currency: CURRENCY }),
    },
    {
      id: 'actions',
      header: t('invoices.fields.actions'),
      isHeaderHidden: true,
      align: 'end',
      cell: (record) => (
        <_InvoicesCollectionActions>
          {canDelete(record) ? (
            <Button
              isCompact
              size="smallTight"
              variant="quiet"
              label={t('invoices.actions.delete')}
              aria-label={t('invoices.actions.deleteNamed', {
                name: record.number,
              })}
              onClick={() => setAction({ type: 'delete', record })}
            />
          ) : null}
          {canEdit(record) ? (
            <Button
              isCompact
              size="smallTight"
              variant="quiet"
              label={t('invoices.actions.edit')}
              aria-label={t('invoices.actions.editNamed', {
                name: record.number,
              })}
              onClick={() => setAction({ type: 'edit', record })}
            />
          ) : null}
        </_InvoicesCollectionActions>
      ),
    },
  ];

  return (
    <_InvoicesCollectionRoot aria-label={t('invoices.title')}>
      {list.totals && list.status !== 'empty' ? (
        <InvoiceTotals totals={list.totals} />
      ) : null}

      {list.status === 'empty' ? null : (
        <_InvoicesCollectionToolbar>
          <_InvoicesCollectionSearch>
            <SearchField
              label={t('invoices.filters.search')}
              value={criteria.q}
              onSearch={(q) => onCriteriaChange({ q }, { replace: true })}
            />
          </_InvoicesCollectionSearch>
          <_InvoicesCollectionFilter>
            <Field label={t('invoices.fields.status')}>
              {(control) => (
                <Select
                  {...control}
                  controlSize="small"
                  value={criteria.status}
                  onChange={(event) => {
                    const status = INVOICE_STATUS_FILTERS.find(
                      (option) => option === event.target.value,
                    );
                    if (status) onCriteriaChange({ status });
                  }}
                  options={INVOICE_STATUS_FILTERS.map((status) => ({
                    value: status,
                    label: t(`invoices.status.${status}`),
                  }))}
                />
              )}
            </Field>
          </_InvoicesCollectionFilter>
          {createButton}
        </_InvoicesCollectionToolbar>
      )}

      {/* Always there, so a new result count is announced. */}
      <_InvoicesCollectionSummary role="status">
        {list.total === null || list.status === 'empty'
          ? null
          : t('invoices.list.total', {
              count: formatNumber(list.total, { locale: lang }),
            })}
      </_InvoicesCollectionSummary>

      {list.refreshErrorKey ? (
        <OutdatedNotice
          reason={t(list.refreshErrorKey)}
          onRefresh={list.reload}
          isRefreshing={list.isFetching}
        />
      ) : null}

      {list.status === 'loading' ? (
        <LoadingState label={t('invoices.list.loading')} />
      ) : null}

      {list.loadErrorKey ? (
        <ErrorState
          title={t('invoices.list.errorTitle')}
          description={t(list.loadErrorKey)}
          onRetry={list.reload}
          isRetrying={list.isFetching}
        />
      ) : null}

      {list.status === 'empty' ? (
        <EmptyState
          title={t('invoices.list.emptyTitle')}
          description={t('invoices.list.emptyDescription')}
          action={createButton}
        />
      ) : null}

      {list.status === 'noMatches' ? (
        <EmptyState
          title={t('invoices.list.noMatchesTitle')}
          description={t('invoices.list.noMatchesDescription')}
          action={
            <Button
              isCompact
              size="small"
              variant="secondary"
              label={t('invoices.filters.clear')}
              onClick={() => onCriteriaChange({ q: '', status: 'all' })}
            />
          }
        />
      ) : null}

      {list.status === 'ready' ? (
        <>
          <DataTable
            label={t('invoices.title')}
            columns={columns}
            rows={list.rows}
            getRowKey={(record) => record.id}
            sort={criteria.sort}
            onSortChange={(sort) => onCriteriaChange({ sort })}
            isBusy={list.isReplacing}
          />
          <Pagination
            page={criteria.page}
            pageCount={list.pageCount}
            onPageChange={(page) => onCriteriaChange({ page })}
          />
        </>
      ) : null}

      <InvoiceDialogs
        action={action}
        onClose={() => setAction(null)}
        fallbackFocus={() => createRef.current}
      />
    </_InvoicesCollectionRoot>
  );
};
