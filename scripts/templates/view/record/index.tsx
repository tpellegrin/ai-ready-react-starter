// gen:delete-start
import { useNavigate } from 'react-router-dom';

// gen:delete-end
// gen:data-start
import { DataProvider } from 'api/DataProvider';
// gen:data-end
import { __Entity__Record } from 'features/__feature_path__';
import { usePathParams } from 'globals/navigation/pathParams';
import { paths } from 'globals/paths';
import { useI18n } from 'i18n/provider';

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
 * One record's page (paths.__key__). The address holds its id, so it can be
 * linked and reloaded; the feature brings the h1 (the record's name).
 */
export function __Name__() {
  const { t } = useI18n();
  // gen:delete-start
  const navigate = useNavigate();
  // gen:delete-end
  const { __param__ } = usePathParams(paths.__key__);
  return (
    // gen:user-start
    <UserPageLayout>
    {/* gen:user-end */}
    {/* gen:guest-start */}
    <___Name__Root forwardedAs="main" width="text">
    {/* gen:guest-end */}
    {/* gen:public-start */}
    <PublicPageLayout>
    <___Name__Root width="text">
    {/* gen:public-end */}
    {/* gen:data-start */}
      <DataProvider>
    {/* gen:data-end */}
      <__Entity__Record
        // Another id is another record: nothing carries over between them.
        key={__param__}
        id={__param__}
        back={{ to: paths.__listKey__, label: t('__listTitle__') }}
        // gen:delete-start
        // Replaced, so Back does not return to a record that is gone.
        onDeleted={() => {
          navigate(paths.__listKey__, { replace: true });
        }}
        // gen:delete-end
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
