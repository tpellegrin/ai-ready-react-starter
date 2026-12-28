// gen:write-start
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { Button } from 'components/Button';
import { Field } from 'components/Form/Field';
import { Input } from 'components/Form/Input';
import { Select } from 'components/Form/Select';
import { InlineAlert } from 'components/InlineAlert';
import { useFieldErrorMessage, useFormSubmission } from 'forms';
import { useI18n } from 'i18n/provider';

import {
  __ENTITY___STATUSES,
  __entity__FormSchema,
  type __Entity__,
  type __Entity__FormValues,
  type __Entity__Input,
} from '../../model';
import { useSave__Entity__ } from '../../queries';

import { ___Entity__FormActions, ___Entity__FormRoot } from './styles';

type Props = {
  /** Record to edit; omit to create one. */
  record?: __Entity__ | undefined;
  onSaved: (saved: __Entity__) => void;
  onCancel: () => void;
  onSubmittingChange: (isSubmitting: boolean) => void;
};

const newValues: __Entity__FormValues = { name: '', status: 'active' };
const toValues = ({ name, status }: __Entity__): __Entity__FormValues => ({
  name,
  status,
});

/** Mounted once per opening, so it always starts from the current record. */
export const __Entity__Form = ({
  record,
  onSaved,
  onCancel,
  onSubmittingChange,
}: Props) => {
  const { t } = useI18n();
  const fieldError = useFieldErrorMessage();
  const save = useSave__Entity__();
  const form = useForm<__Entity__FormValues, unknown, __Entity__Input>({
    resolver: zodResolver(__entity__FormSchema),
    defaultValues: record ? toValues(record) : newValues,
  });
  const { onSubmit, isSubmitting, formErrorKey } = useFormSubmission({
    form,
    fields: ['name', 'status'],
    submit: (input) => save.mutateAsync({ id: record?.id, input }),
    onSuccess: onSaved,
    onSubmittingChange,
  });
  const { errors } = form.formState;

  return (
    <___Entity__FormRoot noValidate onSubmit={onSubmit}>
      {formErrorKey ? (
        <InlineAlert tone="error">{t(formErrorKey)}</InlineAlert>
      ) : null}

      <Field
        label={t('__feature__.fields.name')}
        error={fieldError(errors.name)}
        required
      >
        {(control) => (
          <Input {...control} {...form.register('name')} autoComplete="off" />
        )}
      </Field>

      <Field
        label={t('__feature__.fields.status')}
        error={fieldError(errors.status)}
      >
        {(control) => (
          <Select
            {...control}
            {...form.register('status')}
            options={__ENTITY___STATUSES.map((status) => ({
              value: status,
              label: t(`__feature__.status.${status}`),
            }))}
          />
        )}
      </Field>

      <___Entity__FormActions>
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
      </___Entity__FormActions>
    </___Entity__FormRoot>
  );
};
// gen:write-end
