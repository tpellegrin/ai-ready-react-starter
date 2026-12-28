import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from 'components/Button';
import { Flex } from 'components/Flex';
import { Field } from 'components/Form/Field';
import { Input } from 'components/Form/Input';
import { InlineAlert } from 'components/InlineAlert';
import { useFieldErrorMessage, useFormSubmission } from 'forms';
import { useI18n } from 'i18n/provider';

/** Messages are codes; FORM_ERROR_KEYS (src/forms/messages.ts) says them. */
const itemSchema = z.object({
  name: z.string().trim().min(1, 'required').max(80, 'tooLong'),
  email: z.email('email'),
});
export type ItemInput = z.infer<typeof itemSchema>;

type Props = {
  /** What is stored; empty texts for a new one. */
  initial: ItemInput;
  /** Localized: t('items.fields.name'), … */
  labels: Record<keyof ItemInput, string>;
  /** useSaveItem().mutateAsync, see api/writes. */
  save: (input: ItemInput) => Promise<{ id: string }>;
  onSaved: (saved: { id: string }) => void;
  onCancel: () => void;
  /** For what surrounds the form, such as a dialog that must stay open. */
  onSubmittingChange?: (isSubmitting: boolean) => void;
};

export const ItemForm = ({
  initial,
  labels,
  save,
  onSaved,
  onCancel,
  onSubmittingChange,
}: Props) => {
  const { t } = useI18n();
  const fieldError = useFieldErrorMessage();
  const form = useForm<ItemInput>({
    resolver: zodResolver(itemSchema),
    defaultValues: initial,
  });
  // A 422 with { "errors": { "email": ["taken"] } } marks and focuses the
  // email field; any other failure becomes the message above the form.
  const { onSubmit, isSubmitting, formErrorKey } = useFormSubmission({
    form,
    fields: ['name', 'email'],
    submit: save,
    onSuccess: onSaved,
    onSubmittingChange,
  });
  const { errors } = form.formState;

  return (
    <form noValidate onSubmit={onSubmit}>
      <Flex alignItems="stretch">
        {formErrorKey ? (
          <InlineAlert tone="error">{t(formErrorKey)}</InlineAlert>
        ) : null}
        <Field label={labels.name} error={fieldError(errors.name)} required>
          {(control) => <Input {...control} {...form.register('name')} />}
        </Field>
        <Field label={labels.email} error={fieldError(errors.email)} required>
          {(control) => (
            <Input {...control} {...form.register('email')} type="email" />
          )}
        </Field>
        <Flex direction="row" gap="xs" justifyContent="flex-end">
          <Button
            isCompact
            variant="secondary"
            label={t('common.actions.cancel')}
            disabled={isSubmitting}
            onClick={onCancel}
          />
          <Button
            isCompact
            type="submit"
            label={t('common.actions.save')}
            isPending={isSubmitting}
            pendingLabel={t('common.status.saving')}
          />
        </Flex>
      </Flex>
    </form>
  );
};
