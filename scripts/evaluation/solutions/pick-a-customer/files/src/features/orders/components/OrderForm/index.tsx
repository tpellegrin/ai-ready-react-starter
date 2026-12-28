import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { getErrorMessageKey } from 'api/http';
import { Button } from 'components/Button';
import { Combobox } from 'components/Form/Combobox';
import { Field } from 'components/Form/Field';
import { Textarea } from 'components/Form/Textarea';
import { InlineAlert } from 'components/InlineAlert';
import { useToast } from 'components/Toast';
import { useFieldErrorMessage, useFormSubmission } from 'forms';
import { useI18n } from 'i18n/provider';
import { runDetached } from 'utils/async';

import {
  ORDER_ERROR_KEYS,
  orderFormSchema,
  type OrderFormValues,
  type OrderInput,
} from '../../model';
import { customerSearchQuery, useCreateOrder } from '../../queries';

import { _OrderFormCity, _OrderFormRoot } from './styles';

const EMPTY: OrderFormValues = { customer: null, note: '' };

/** One order after the other: empty again as soon as one is saved. */
export const OrderForm = () => {
  const { t } = useI18n();
  const { showToast } = useToast();
  const fieldError = useFieldErrorMessage(ORDER_ERROR_KEYS);
  const create = useCreateOrder();
  const [term, setTerm] = useState<string | null>(null);
  const customers = useQuery(customerSearchQuery(term));
  const found = customers.data?.items ?? [];

  const form = useForm<OrderFormValues, unknown, OrderInput>({
    resolver: zodResolver(orderFormSchema),
    defaultValues: EMPTY,
  });
  const { onSubmit, isSubmitting, formErrorKey } = useFormSubmission({
    form,
    fields: { customerId: 'customer', note: 'note' },
    submit: create.mutateAsync,
    onSuccess: ({ number }) => {
      showToast({
        title: t('orders.feedback.created'),
        description: t('orders.feedback.number', { number }),
      });
      form.reset(EMPTY, { keepFieldsRef: true });
      form.setFocus('customer');
    },
  });

  return (
    <_OrderFormRoot noValidate onSubmit={onSubmit}>
      {formErrorKey ? (
        <InlineAlert tone="error">{t(formErrorKey)}</InlineAlert>
      ) : null}
      <Controller
        control={form.control}
        name="customer"
        render={({ field, fieldState }) => (
          <Field
            label={t('orders.fields.customer')}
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
                options={found}
                hasMore={(customers.data?.total ?? 0) > found.length}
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
                    {name} <_OrderFormCity>{city}</_OrderFormCity>
                  </>
                )}
              />
            )}
          </Field>
        )}
      />
      <Field
        label={t('orders.fields.note')}
        error={fieldError(form.formState.errors.note)}
      >
        {(control) => <Textarea {...control} {...form.register('note')} />}
      </Field>
      <Button
        isCompact
        type="submit"
        label={t('orders.actions.create')}
        isPending={isSubmitting}
        pendingLabel={t('common.status.saving')}
      />
    </_OrderFormRoot>
  );
};
