import { ButtonLink } from 'components/Button';
import { Flex } from 'components/Flex';
import { Text } from 'components/Text';
import { useI18n } from 'i18n/provider';

import { SystemPageLayout } from '../common/SystemPageLayout';

/** Rendered for paths no route group defines (see containers/routing). */
export const NotFound = () => {
  const { t } = useI18n();
  return (
    <SystemPageLayout title={t('errors.notFound.title')}>
      <Text>{t('errors.notFound.description')}</Text>
      <Flex direction="row">
        <ButtonLink isCompact to="/" label={t('errors.actions.goHome')} />
      </Flex>
    </SystemPageLayout>
  );
};
