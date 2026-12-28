__dataImport__
import { PageHeader } from 'components/PageHeader';
import { useI18n } from 'i18n/provider';
__featureImport__
import { PublicPageLayout } from '../common/PublicPageLayout';
import { ___Name__Root } from './styles';

/**
 * Public page (paths.__key__): open to everyone, whatever the session. The
 * layout brings header, `main` and footer; the page brings its sections and
 * its one `h1`. Data and forms belong in a feature (`pnpm gen feature`).
 */
export function __Name__() {
  const { t } = useI18n();
  return (
    <PublicPageLayout>
      <___Name__Root width="text">
        <PageHeader
          title={t('public.__key__.title')}
          description={t('public.__key__.intro')}
        />
        __featureElement__
      </___Name__Root>
    </PublicPageLayout>
  );
}
