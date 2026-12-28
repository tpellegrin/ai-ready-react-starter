import {
  keepPreviousData,
  queryOptions,
  useQuery,
} from '@tanstack/react-query';
import { useState } from 'react';
import { z } from 'zod';

import { apiClient } from 'api/client';
import { getErrorMessageKey } from 'api/http';
import { Combobox } from 'components/Form/Combobox';
import { Field } from 'components/Form/Field';
import { useI18n } from 'i18n/provider';
import { runDetached } from 'utils/async';

/** In the feature: model.ts, api.ts and queries.ts. */
const optionSchema = z.object({ id: z.string(), name: z.string() });
const pageSchema = z.object({
  items: z.array(optionSchema),
  total: z.number(),
});
type Option = z.infer<typeof optionSchema>;

/** The server searches and returns one short page; null asks for nothing. */
const optionSearchQuery = (term: string | null) =>
  queryOptions({
    queryKey: ['items', 'options', term],
    queryFn: ({ signal }) =>
      apiClient.request({
        path: '/items',
        query: { q: term ?? '', pageSize: 20 },
        schema: pageSchema,
        signal,
      }),
    enabled: term !== null,
    placeholderData: keepPreviousData,
  });

type Props = {
  /** Localized: t('orders.fields.item'). */
  label: string;
  value: Option | null;
  onChange: (option: Option | null) => void;
  error?: string | undefined;
};

/** In a form: inside a React Hook Form `Controller`. */
export const ItemPicker = ({ label, value, onChange, error }: Props) => {
  const { t } = useI18n();
  const [term, setTerm] = useState<string | null>(null);
  const found = useQuery(optionSearchQuery(term));

  return (
    <Field label={label} error={error} required>
      {(control) => (
        <Combobox
          {...control}
          value={value}
          onChange={onChange}
          options={found.data?.items ?? []}
          hasMore={(found.data?.total ?? 0) > (found.data?.items.length ?? 0)}
          onSearch={setTerm}
          isLoading={found.isPending || found.isPlaceholderData}
          error={found.isError ? t(getErrorMessageKey(found.error)) : undefined}
          onRetry={() => runDetached(found.refetch())}
          getKey={({ id }) => id}
          getLabel={({ name }) => name}
        />
      )}
    </Field>
  );
};
