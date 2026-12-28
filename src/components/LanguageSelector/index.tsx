import { Select } from 'components/Form/Select';
import { LANGUAGES, OFFERED_LOCALES } from 'i18n/languages';
import { useI18n } from 'i18n/provider';

import { _LanguageSelectorRoot } from './styles';

/**
 * Compact, labelled language switcher (native select: keyboard friendly) for
 * the languages in src/i18n/languages.ts. Nothing when there is only one.
 */
export const LanguageSelector = () => {
  const { lang, setLang, t } = useI18n();
  if (OFFERED_LOCALES.length < 2) return null;
  return (
    <_LanguageSelectorRoot>
      <Select
        controlSize="small"
        aria-label={t('flow.common.language.selectorAria')}
        value={lang}
        onChange={(event) => {
          const chosen = OFFERED_LOCALES.find(
            (locale) => locale === event.target.value,
          );
          if (chosen) setLang(chosen);
        }}
        options={OFFERED_LOCALES.map((locale) => ({
          value: locale,
          label: LANGUAGES[locale].name,
        }))}
      />
    </_LanguageSelectorRoot>
  );
};
