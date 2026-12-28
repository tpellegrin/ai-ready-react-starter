import { useQuery } from '@tanstack/react-query';

import { getErrorMessageKey } from 'api/http';
import { describeQuery } from 'api/queryView';
import { EmptyState } from 'components/EmptyState';
import { ErrorState } from 'components/ErrorState';
import { LoadingState } from 'components/LoadingState';
import { OutdatedNotice } from 'components/OutdatedNotice';
import { useI18n } from 'i18n/provider';
import { runDetached } from 'utils/async';

// In the feature: './queries', see pnpm catalog --task call-api
import { itemListQuery } from './call-api';

type Props = {
  /** Localized: t('items.list.error'), t('items.list.empty'). */
  labels: { error: string; empty: string };
};

export const ItemList = ({ labels }: Props) => {
  const { t } = useI18n();
  const items = useQuery(itemListQuery());
  const view = describeQuery(items);
  const reload = () => runDetached(items.refetch());

  if (view.status === 'loading') return <LoadingState />;
  if (view.status === 'error') {
    return (
      <ErrorState
        title={labels.error}
        description={t(getErrorMessageKey(view.error))}
        onRetry={reload}
        isRetrying={items.isFetching}
      />
    );
  }
  return (
    <>
      {/* Loaded before, but the last refresh failed: keep it, and say so. */}
      {view.refreshError ? (
        <OutdatedNotice
          reason={t(getErrorMessageKey(view.refreshError))}
          onRefresh={reload}
          isRefreshing={items.isFetching}
        />
      ) : null}
      {view.data.length ? (
        <ul>
          {view.data.map(({ id, name }) => (
            <li key={id}>{name}</li>
          ))}
        </ul>
      ) : (
        <EmptyState title={labels.empty} />
      )}
    </>
  );
};
