import { PageHeader } from 'components/PageHeader';
import { useI18n } from 'i18n/provider';
__featureImport__
import { ___Name__Root } from './styles';

/**
 * Public page (paths.__key__). Pages own their single `main` landmark and
 * `h1`; data and forms belong in a feature (`pnpm gen feature`).
 */
export function __Name__() {
  const { t } = useI18n();
  return (
    <___Name__Root forwardedAs="main" width="text">
      <PageHeader
        title={t('guest.__key__.title')}
        description={t('guest.__key__.intro')}
      />
      __featureElement__
    </___Name__Root>
  );
}
