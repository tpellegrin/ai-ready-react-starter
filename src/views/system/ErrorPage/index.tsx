import type { ComponentType } from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router-dom';

import { Button, ButtonLink } from 'components/Button';
import { Flex } from 'components/Flex';
import { InlineAlert } from 'components/InlineAlert';
import { Text } from 'components/Text';
import { IS_DEV } from 'config';
import { useI18n } from 'i18n/provider';

import {
  SystemPageContent,
  SystemPageLayout,
  type SystemPageProps,
} from '../common/SystemPageLayout';

import { isChunkLoadError, useAppReload } from './logic';
import { _ErrorPageDetails } from './styles';

type Props = { shell: ComponentType<SystemPageProps> };

/**
 * Users see localized copy only; error details are rendered in development
 * builds to speed up debugging.
 */
const RouteError = ({ shell: Shell }: Props) => {
  const error = useRouteError();
  const { t } = useI18n();
  const { isReloading, isOffline, handleReload } = useAppReload();
  const isNotFound = isRouteErrorResponse(error) && error.status === 404;
  const isOutdated = isChunkLoadError(error);
  const copy = isNotFound ? 'notFound' : isOutdated ? 'outdated' : 'generic';

  return (
    <Shell role="alert" title={t(`errors.${copy}.title`)}>
      <Text>{t(`errors.${copy}.description`)}</Text>
      <Flex direction="row" flexWrap="wrap" gap="sm">
        {isOutdated ? (
          <Button
            isCompact
            label={t('errors.actions.reload')}
            isPending={isReloading}
            onClick={handleReload}
          />
        ) : null}
        <ButtonLink
          isCompact
          variant={isOutdated ? 'secondary' : 'primary'}
          to="/"
          label={t('errors.actions.goHome')}
        />
      </Flex>
      {isOffline ? (
        <InlineAlert tone="error" role="none">
          {t('errors.api.network')}
        </InlineAlert>
      ) : null}
      {IS_DEV && error instanceof Error ? (
        <_ErrorPageDetails>{error.stack ?? error.message}</_ErrorPageDetails>
      ) : null}
    </Shell>
  );
};

/** Route error boundary: takes the place of the page that failed. */
export const ErrorPage = () => <RouteError shell={SystemPageLayout} />;

/** The same for a step: the flow shell stays, and has the page's `main`. */
export const StepErrorPage = () => <RouteError shell={SystemPageContent} />;
