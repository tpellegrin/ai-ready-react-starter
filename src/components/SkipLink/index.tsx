import { useI18n } from 'i18n/provider';

import { _SkipLinkRoot } from './styles';

/**
 * First thing in a page header, visible while it has the focus: lets people
 * who use the keyboard go past the navigation. A button, because with hash
 * URLs a link to "#main" would be a route.
 */
export const SkipLink = () => {
  const { t } = useI18n();
  return (
    <_SkipLinkRoot
      onClick={() => {
        // Not the page that is fading out (inert).
        const main = document.querySelector<HTMLElement>(
          'main:not([inert] main)',
        );
        if (!main) return;
        if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
        main.focus();
      }}
    >
      {t('common.navigation.skip')}
    </_SkipLinkRoot>
  );
};
