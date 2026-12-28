import { useQuery } from '@tanstack/react-query';
// gen:write-start
import { useState } from 'react';
// gen:write-end

import { getErrorMessageKey, isApiError } from 'api/http';
import { describeQuery } from 'api/queryView';
// gen:write-start
import { Button } from 'components/Button';
// gen:write-end
import { DescriptionList } from 'components/DescriptionList';
import { ErrorState } from 'components/ErrorState';
import { LoadingState } from 'components/LoadingState';
import { OutdatedNotice } from 'components/OutdatedNotice';
import { PageHeader } from 'components/PageHeader';
import { StatusLabel } from 'components/StatusLabel';
import { formatDate } from 'i18n';
import { useI18n } from 'i18n/provider';
import { runDetached } from 'utils/async';

import { __entity__Query } from '../../queries';
// gen:write-start
import { __Entity__Dialogs, type __Entity__Action } from '../__Entity__Dialogs';
// gen:write-end

import { ___Entity__RecordRoot } from './styles';

type Props = {
  /** Comes from the address, so it may be anything. */
  id: string;
  /** The page this record belongs to. */
  back: { to: string; label: string };
  // gen:delete-start
  /** The record is gone: leave its page. */
  onDeleted: () => void;
  // gen:delete-end
};

/** One record on its own page, h1 included. */
export const __Entity__Record = ({
  id,
  back,
  // gen:delete-start
  onDeleted,
  // gen:delete-end
}: Props) => {
  const { t, lang } = useI18n();
  const query = useQuery(__entity__Query(id));
  const view = describeQuery(query);
  // gen:write-start
  const [action, setAction] = useState<__Entity__Action | null>(null);
  // gen:write-end
  const reload = () => runDetached(query.refetch());

  const record = view.status === 'ready' ? view.data : null;
  const isMissing =
    view.status === 'error' &&
    isApiError(view.error) &&
    [404, 410].includes(view.error.status ?? 0);

  return (
    <___Entity__RecordRoot>
      {/* The same heading from the first moment on: it gets the focus when
          the page opens and keeps it while the record arrives. */}
      <PageHeader
        title={
          record?.name ??
          t(
            isMissing
              ? '__feature__.record.missingTitle'
              : '__feature__.record.title',
          )
        }
        description={
          isMissing ? t('__feature__.record.missingDescription') : undefined
        }
        back={back}
        status={
          record ? (
            <StatusLabel
              tone={record.status === 'active' ? 'success' : 'neutral'}
            >
              {t(`__feature__.status.${record.status}`)}
            </StatusLabel>
          ) : undefined
        }
        // gen:write-start
        actions={
          record ? (
            <>
              <Button
              isCompact
              size="small"
              variant="secondary"
              label={t('__feature__.actions.edit')}
              onClick={() => setAction({ type: 'edit', record })}
            />
            {/* gen:delete-start */}
            <Button
              isCompact
              size="small"
              variant="quiet"
              label={t('__feature__.actions.delete')}
              onClick={() => setAction({ type: 'delete', record })}
            />
            {/* gen:delete-end */}
            </>
          ) : undefined
        }
        // gen:write-end
      />

      {view.status === 'loading' ? (
        <LoadingState label={t('__feature__.record.loading')} />
      ) : null}

      {view.status === 'error' && !isMissing ? (
        <ErrorState
          title={t('__feature__.record.errorTitle')}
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
        <DescriptionList
          items={[
            {
              label: t('__feature__.fields.updatedAt'),
              value: formatDate(record.updatedAt, {
                locale: lang,
                timeStyle: 'short',
              }),
            },
          ]}
        />
      ) : null}
      {/* gen:write-start */}

      <__Entity__Dialogs
        action={action}
        onClose={() => setAction(null)}
        // gen:delete-start
        onDeleted={onDeleted}
        // gen:delete-end
      />
      {/* gen:write-end */}
    </___Entity__RecordRoot>
  );
};
