import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

import { getErrorMessageKey, isApiError } from 'api/http';
import { describeQuery } from 'api/queryView';
import { Button } from 'components/Button';
import { DescriptionList } from 'components/DescriptionList';
import { ErrorState } from 'components/ErrorState';
import { LoadingState } from 'components/LoadingState';
import { OutdatedNotice } from 'components/OutdatedNotice';
import { PageHeader } from 'components/PageHeader';
import { formatCurrency, formatDate } from 'i18n';
import { useI18n } from 'i18n/provider';
import { runDetached } from 'utils/async';

import { canDelete, canEdit, CURRENCY } from '../../model';
import { invoiceQuery } from '../../queries';
import { InvoiceDialogs, type InvoiceAction } from '../InvoiceDialogs';
import { InvoiceStatusLabel } from '../InvoiceStatusLabel';

import {
  _InvoiceRecordAmount,
  _InvoiceRecordColumns,
  _InvoiceRecordDetails,
  _InvoiceRecordRoot,
} from './styles';

type Props = {
  /** Comes from the address, so it may be anything. */
  id: string;
  /** The page this record belongs to. */
  back: { to: string; label: string };
  /** The record is gone: leave its page. */
  onDeleted: () => void;
  /** What other features know about it, beside the details. */
  children?: ReactNode;
};

/** One record on its own page, h1 included. */
export const InvoiceRecord = ({ id, back, onDeleted, children }: Props) => {
  const { t, lang } = useI18n();
  const query = useQuery(invoiceQuery(id));
  const view = describeQuery(query);
  const [action, setAction] = useState<InvoiceAction | null>(null);
  const reload = () => runDetached(query.refetch());

  const record = view.status === 'ready' ? view.data : null;
  const isMissing =
    view.status === 'error' &&
    isApiError(view.error) &&
    [404, 410].includes(view.error.status ?? 0);

  return (
    <_InvoiceRecordRoot>
      {/* The same heading from the first moment on: it gets the focus when
          the page opens and keeps it while the record arrives. */}
      <PageHeader
        title={
          record?.number ??
          t(
            isMissing
              ? 'invoices.record.missingTitle'
              : 'invoices.record.title',
          )
        }
        description={
          isMissing ? t('invoices.record.missingDescription') : undefined
        }
        back={back}
        status={
          record ? <InvoiceStatusLabel status={record.status} /> : undefined
        }
        actions={
          record ? (
            <>
              {canEdit(record) ? (
                <Button
                  isCompact
                  size="small"
                  variant="secondary"
                  label={t('invoices.actions.edit')}
                  onClick={() => setAction({ type: 'edit', record })}
                />
              ) : null}
              {canDelete(record) ? (
                <Button
                  isCompact
                  size="small"
                  variant="quiet"
                  label={t('invoices.actions.delete')}
                  onClick={() => setAction({ type: 'delete', record })}
                />
              ) : null}
            </>
          ) : undefined
        }
      />

      {view.status === 'loading' ? (
        <LoadingState label={t('invoices.record.loading')} />
      ) : null}

      {view.status === 'error' && !isMissing ? (
        <ErrorState
          title={t('invoices.record.errorTitle')}
          description={t(getErrorMessageKey(view.error))}
          onRetry={reload}
          isRetrying={query.isFetching}
        />
      ) : null}

      {view.status === 'ready' && view.refreshError ? (
        <OutdatedNotice
          reason={t(getErrorMessageKey(view.refreshError))}
          onRefresh={reload}
          isRefreshing={query.isFetching}
        />
      ) : null}

      {record ? (
        <_InvoiceRecordColumns>
          <_InvoiceRecordDetails>
            <_InvoiceRecordAmount>
              {formatCurrency(record.amountCents / 100, {
                locale: lang,
                currency: CURRENCY,
              })}
            </_InvoiceRecordAmount>
            <DescriptionList
              items={[
                {
                  label: t('invoices.fields.customer'),
                  value: `${record.customer.name}, ${record.customer.city}`,
                },
                { label: t('invoices.fields.subject'), value: record.subject },
                {
                  label: t('invoices.fields.issuedOn'),
                  value: formatDate(record.issuedOn, { locale: lang }),
                },
                {
                  label: t('invoices.fields.dueOn'),
                  value: formatDate(record.dueOn, { locale: lang }),
                },
                {
                  label: t('invoices.fields.updatedAt'),
                  value: formatDate(record.updatedAt, {
                    locale: lang,
                    timeStyle: 'short',
                  }),
                },
              ]}
            />
          </_InvoiceRecordDetails>
          {children}
        </_InvoiceRecordColumns>
      ) : null}

      <InvoiceDialogs
        action={action}
        onClose={() => setAction(null)}
        onDeleted={onDeleted}
      />
    </_InvoiceRecordRoot>
  );
};
