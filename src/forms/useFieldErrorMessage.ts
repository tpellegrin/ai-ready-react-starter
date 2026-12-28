import { useCallback } from 'react';

import type { I18nKey } from 'i18n';
import { useI18n } from 'i18n/provider';

import { getFormErrorKey } from './messages';

/**
 * Turns a field error (whose `message` is an error code) into localized text
 * for Field/Checkbox/RadioGroup `error` props.
 *
 * A feature explains its own codes, or a shared one better, with a constant
 * it owns: `useFieldErrorMessage({ onHold: 'invoices.errors.onHold' })`.
 */
export const useFieldErrorMessage = (
  ownKeys?: Readonly<Record<string, I18nKey>>,
) => {
  const { t } = useI18n();
  return useCallback(
    (error: { message?: string | undefined } | undefined) => {
      const code = error?.message;
      if (!code) return undefined;
      const ownKey =
        ownKeys && Object.hasOwn(ownKeys, code) ? ownKeys[code] : undefined;
      return t(ownKey ?? getFormErrorKey(code));
    },
    [t, ownKeys],
  );
};
