import { useAuth } from 'auth/useAuth';
import { ButtonLink } from 'components/Button';
import { paths } from 'globals/paths';
import { useI18n } from 'i18n/provider';

/**
 * The way from a public page into the signed-in area. While the session is
 * checked it offers signing in, which is right for most visitors and leads
 * the others straight in. To bring people back to this page instead, link to
 * `buildSignInRedirect(paths.signIn, location)` (docs/routing.md).
 */
export const AccountLink = () => {
  const { t } = useI18n();
  const { isAuthenticated } = useAuth();
  return (
    <ButtonLink
      isCompact
      size="small"
      variant="secondary"
      to={isAuthenticated ? paths.dashboard : paths.signIn}
      label={t(isAuthenticated ? 'public.nav.openApp' : 'public.nav.signIn')}
    />
  );
};
