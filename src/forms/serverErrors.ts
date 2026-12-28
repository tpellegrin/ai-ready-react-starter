import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

import { getFieldErrors, getWriteErrorMessageKey } from 'api/http';
import type { I18nKey } from 'i18n';

/**
 * The fields a form shows, by the names the server uses: a list where form
 * and API agree, otherwise an object, e.g. `{ customerId: 'customer' }`.
 */
export type ServerFields<TValues extends FieldValues> =
  | readonly Path<TValues>[]
  | Readonly<Record<string, Path<TValues>>>;

const toPairs = <TValues extends FieldValues>(
  fields: ServerFields<TValues>,
): (readonly [string, Path<TValues>])[] =>
  Array.isArray(fields)
    ? (fields as readonly Path<TValues>[]).map((name) => [name, name] as const)
    : Object.entries(fields as Readonly<Record<string, Path<TValues>>>);

/**
 * Applies a 422 validation response to React Hook Form fields and focuses the
 * first invalid one. Returns false when the error has no field errors for
 * these fields, so the caller can show a form-level message instead.
 */
export const applyServerFieldErrors = <TValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TValues>,
  fields: ServerFields<TValues>,
): boolean => {
  const fieldErrors = getFieldErrors(error);
  if (!fieldErrors) return false;

  let applied = false;
  for (const [name, field] of toPairs(fields)) {
    const [code] = fieldErrors[name] ?? [];
    if (!code) continue;
    setError(
      field,
      { type: 'server', message: code },
      { shouldFocus: !applied },
    );
    applied = true;
  }
  return applied;
};

/**
 * Applies a failed submission to the form and returns the form-level message
 * to show above it. Server field codes the form has no field for are never
 * dropped silently: the message says that something else was rejected.
 */
export const applyServerErrors = <TValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TValues>,
  fields: ServerFields<TValues>,
): I18nKey => {
  const rejected = Object.entries(getFieldErrors(error) ?? {})
    .filter(([, codes]) => codes.length > 0)
    .map(([field]) => field);
  if (!rejected.length) return getWriteErrorMessageKey(error);

  const known = toPairs(fields).map(([name]) => name);
  const hasUnknown = rejected.some((field) => !known.includes(field));
  const applied = applyServerFieldErrors(error, setError, fields);
  if (!applied) return 'forms.errors.unknownFields';
  return hasUnknown ? 'forms.errors.summaryWithOthers' : 'forms.errors.summary';
};
