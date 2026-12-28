import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import type { I18nKey } from 'i18n';
import { runDetached } from 'utils/async';

import { applyServerErrors, type ServerFields } from './serverErrors';

/**
 * Submits a React Hook Form to the server, the same way in every form:
 *
 * - One request at a time: a second Enter or double click is ignored, also
 *   before the button shows its pending state.
 * - A 422 marks the fields the form knows and focuses the first; anything
 *   else becomes one form-level message. What was typed always stays.
 * - `onSuccess` runs once the server confirmed, and only while the form is
 *   still on screen.
 *
 *   const { onSubmit, isSubmitting, formErrorKey } = useFormSubmission({
 *     form, fields: ['name'], submit: save.mutateAsync, onSuccess: onSaved,
 *   });
 */
export const useFormSubmission = <
  TValues extends FieldValues,
  TOutput,
  TResult,
>({
  form,
  fields,
  submit,
  onSuccess,
  onSubmittingChange,
}: {
  form: UseFormReturn<TValues, unknown, TOutput>;
  /**
   * Every field the form shows: 422 codes for these go next to them. An
   * object where the API has other names: `{ customerId: 'customer' }`.
   */
  fields: ServerFields<TValues>;
  submit: (values: TOutput) => Promise<TResult>;
  onSuccess: (result: TResult) => void;
  /** For what surrounds the form, e.g. a dialog that must stay open. */
  onSubmittingChange?: ((isSubmitting: boolean) => void) | undefined;
}) => {
  const [formErrorKey, setFormErrorKey] = useState<I18nKey | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inFlight = useRef(false);
  const isMounted = useRef(false);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const report = (next: boolean) => {
    setIsSubmitting(next);
    onSubmittingChange?.(next);
  };
  const send = async (values: TOutput) => {
    if (inFlight.current) return;
    inFlight.current = true;
    report(true);
    setFormErrorKey(null);
    let outcome: { result: TResult } | { error: unknown };
    try {
      outcome = { result: await submit(values) };
    } catch (error) {
      outcome = { error };
    }
    inFlight.current = false;
    if (!isMounted.current) return;
    report(false);
    if ('error' in outcome) {
      setFormErrorKey(applyServerErrors(outcome.error, form.setError, fields));
    } else {
      onSuccess(outcome.result);
    }
  };

  return {
    onSubmit: (event: FormEvent<HTMLFormElement>) => {
      const submitted = form.handleSubmit(send)(event);
      runDetached(submitted);
    },
    isSubmitting,
    formErrorKey,
  };
};
