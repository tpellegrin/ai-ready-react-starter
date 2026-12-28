// gen:data-start
import { DataProvider } from 'api/DataProvider';
// gen:data-end
import { __Feature__Collection, __entity__Search } from 'features/__feature_path__';
// gen:record-start
import { buildPath } from 'globals/navigation/pathParams';
// gen:record-end
import { useSearchCriteria } from 'globals/navigation/searchCriteria';
// gen:record-start
import { paths } from 'globals/paths';
// gen:record-end
import { useI18n } from 'i18n/provider';
// gen:open-start
import { PageHeader } from 'components/PageHeader';
// gen:open-end

// gen:user-start
import { UserPageLayout } from '../common/UserPageLayout';
// gen:user-end
// gen:public-start
import { PublicPageLayout } from '../common/PublicPageLayout';
// gen:public-end
// gen:open-start
import { ___Name__Root } from './styles';
// gen:open-end

/**
 * List page (paths.__key__). Search, filters, sort and page live in its
 * address, so what is on screen can be shared, reloaded and left with Back.
 */
export function __Name__() {
  const { t } = useI18n();
  const { criteria, setCriteria } = useSearchCriteria(__entity__Search);
  return (
    // gen:user-start
    <UserPageLayout title={t('user.__key__.title')} width="wide">
    {/* gen:user-end */}
    {/* gen:guest-start */}
    <___Name__Root forwardedAs="main" width="wide">
      <PageHeader title={t('guest.__key__.title')} />
    {/* gen:guest-end */}
    {/* gen:public-start */}
    <PublicPageLayout>
    <___Name__Root width="wide">
      <PageHeader title={t('public.__key__.title')} />
    {/* gen:public-end */}
    {/* gen:data-start */}
      <DataProvider>
    {/* gen:data-end */}
      <__Feature__Collection
        criteria={criteria}
        onCriteriaChange={setCriteria}
        // gen:record-start
        recordHref={(id) => buildPath(paths.__recordKey__, { __recordParam__: id })}
        // gen:record-end
        // starter:gen __entity__-record-link (`pnpm gen view --entry detail` links the rows above)
      />
    {/* gen:data-start */}
      </DataProvider>
    {/* gen:data-end */}
    {/* gen:public-start */}
    </___Name__Root>
    </PublicPageLayout>
    {/* gen:public-end */}
    {/* gen:user-start */}
    </UserPageLayout>
    // gen:user-end
    // gen:guest-start
    </___Name__Root>
    // gen:guest-end
  );
}
