import { useState } from 'react';

import { useAuth } from 'auth/useAuth';
import { Button } from 'components/Button';
import { InlineAlert } from 'components/InlineAlert';
import { Text } from 'components/Text';
import { useI18n } from 'i18n/provider';
import { runDetached } from 'utils/async';

/** In a view or layout; features receive the user as a prop. */
export const Account = ({ signOutLabel }: { signOutLabel: string }) => {
  const { t } = useI18n();
  const { user, signOut } = useAuth();
  const [hasFailed, setHasFailed] = useState(false);
  if (!user) return null;
  return (
    <>
      <Text>{user.name}</Text>
      {hasFailed ? (
        <InlineAlert tone="error">{t('auth.signOut.error')}</InlineAlert>
      ) : null}
      <Button
        isCompact
        label={signOutLabel}
        onClick={() => runDetached(signOut(), () => setHasFailed(true))}
      />
    </>
  );
};
