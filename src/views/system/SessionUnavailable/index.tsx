import { getAuthErrorMessageKey } from 'auth/messages';
import { ErrorState } from 'components/ErrorState';
import { useI18n } from 'i18n/provider';

import { SystemPageLayout } from '../common/SystemPageLayout';

type Props = {
  /** Why the restore failed (useAuth().error): network, server, timeout. */
  error: unknown;
  onRetry: () => void;
};

/**
 * Session restore failed (network/server/timeout). Recoverable: retry
 * re-runs it. The app cannot tell whether the user is signed in, so it
 * routes nowhere until the check succeeds.
 */
export const SessionUnavailable = ({ error, onRetry }: Props) => {
  const { t } = useI18n();
  return (
    <SystemPageLayout title={t('errors.session.title')}>
      <ErrorState
        title={t(getAuthErrorMessageKey(error))}
        description={t('errors.session.description')}
        onRetry={onRetry}
      />
    </SystemPageLayout>
  );
};
