import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { getErrorMessageKey } from 'api/http';
import { Button } from 'components/Button';
import { Combobox } from 'components/Form/Combobox';
import { Field } from 'components/Form/Field';
import { Input } from 'components/Form/Input';
import { Select } from 'components/Form/Select';
import { InlineAlert } from 'components/InlineAlert';
import { useFieldErrorMessage, useFormSubmission } from 'forms';
import { useI18n } from 'i18n/provider';
import { runDetached } from 'utils/async';

import {
  CURRENCY,
  INVOICE_ERROR_KEYS,
  INVOICE_FORM_STATUSES,
  invoiceFormSchema,
  type Invoice,
  type InvoiceFormValues,
  type InvoiceInput,
} from '../../model';
import { customerSearchQuery, useSaveInvoice } from '../../queries';

import { newInvoice, toFormValues } from './logic';
import {
  _InvoiceFormActions,
  _InvoiceFormCity,
  _InvoiceFormPair,
  _InvoiceFormRoot,
} from './styles';

type Props = {
  /** Record to edit; omit to create one. */
  record?: Invoice | undefined;
  onSaved: (saved: Invoice) => void;
  onCancel: () => void;
  onSubmittingChange: (isSubmitting: boolean) => void;
};

/** Mounted once per opening, so it always starts from the current record. */
export const InvoiceForm = ({
  record,
  onSaved,
  onCancel,
  onSubmittingChange,
}: Props) => {
  const { t } = useI18n();
  const fieldError = useFieldErrorMessage(INVOICE_ERROR_KEYS);
  const save = useSaveInvoice();
  // Asks for customers once the field is opened, not before.
  const [term, setTerm] = useState<string | null>(null);
  const customers = useQuery(customerSearchQuery(term));

  const form = useForm<InvoiceFormValues, unknown, InvoiceInput>({
    resolver: zodResolver(invoiceFormSchema),
    defaultValues: record ? toFormValues(record) : newInvoice(new Date()),
  });
  const { onSubmit, isSubmitting, formErrorKey } = useFormSubmission({
    form,
    // The API's names for the fields, and the form's.
    fields: {
      customerId: 'customer',
      subject: 'subject',
      amountCents: 'amount',
      issuedOn: 'issuedOn',
      dueOn: 'dueOn',
      status: 'status',
    },
    submit: (input) => save.mutateAsync({ id: record?.id, input }),
    onSuccess: onSaved,
    onSubmittingChange,
  });
  const { errors } = form.formState;

  return (
    <_InvoiceFormRoot noValidate onSubmit={onSubmit}>
      {formErrorKey ? (
        <InlineAlert tone="error">{t(formErrorKey)}</InlineAlert>
      ) : null}

      <Controller
        control={form.control}
        name="customer"
        render={({ field, fieldState }) => (
          <Field
            label={t('invoices.fields.customer')}
            error={fieldError(fieldState.error)}
            required
          >
            {(control) => (
              <Combobox
                {...control}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                options={customers.data?.items ?? []}
                hasMore={
                  (customers.data?.total ?? 0) >
                  (customers.data?.items.length ?? 0)
                }
                onSearch={setTerm}
                isLoading={customers.isPending || customers.isPlaceholderData}
                error={
                  customers.isError
                    ? t(getErrorMessageKey(customers.error))
                    : undefined
                }
                onRetry={() => runDetached(customers.refetch())}
                getKey={({ id }) => id}
                getLabel={({ name }) => name}
                renderOption={({ name, city }) => (
                  <>
                    {name} <_InvoiceFormCity>{city}</_InvoiceFormCity>
                  </>
                )}
              />
            )}
          </Field>
        )}
      />

      <Field
        label={t('invoices.fields.subject')}
        error={fieldError(errors.subject)}
        required
      >
        {(control) => (
          <Input
            {...control}
            {...form.register('subject')}
            autoComplete="off"
          />
        )}
      </Field>

      <_InvoiceFormPair>
        <Controller
          control={form.control}
          name="amount"
          render={({ field, fieldState }) => (
            <Field
              label={t('invoices.fields.amount')}
              error={fieldError(fieldState.error)}
              required
            >
              {(control) => (
                <Input
                  {...control}
                  ref={field.ref}
                  name={field.name}
                  format="currency"
                  currency={CURRENCY}
                  inputMode="decimal"
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            </Field>
          )}
        />
        <Field
          label={t('invoices.fields.status')}
          error={fieldError(errors.status)}
        >
          {(control) => (
            <Select
              {...control}
              {...form.register('status')}
              options={INVOICE_FORM_STATUSES.map((status) => ({
                value: status,
                label: t(`invoices.status.${status}`),
              }))}
            />
          )}
        </Field>
      </_InvoiceFormPair>

      <_InvoiceFormPair>
        <Field
          label={t('invoices.fields.issuedOn')}
          error={fieldError(errors.issuedOn)}
          required
        >
          {(control) => (
            <Input {...control} {...form.register('issuedOn')} type="date" />
          )}
        </Field>
        <Field
          label={t('invoices.fields.dueOn')}
          error={fieldError(errors.dueOn)}
          required
        >
          {(control) => (
            <Input {...control} {...form.register('dueOn')} type="date" />
          )}
        </Field>
      </_InvoiceFormPair>

      <_InvoiceFormActions>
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
      </_InvoiceFormActions>
    </_InvoiceFormRoot>
  );
};
