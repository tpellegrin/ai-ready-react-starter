import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { useFormSubmission } from 'forms';

import {
  resourceFormSchema,
  type Resource,
  type ResourceFormOutput,
  type ResourceFormValues,
} from '../../model';
import { useSaveResource } from '../../queries';

const emptyValues: ResourceFormValues = {
  name: '',
  description: '',
  category: 'general',
  quantity: null,
  status: 'active',
  featured: false,
};

const toFormValues = (resource: Resource): ResourceFormValues => ({
  name: resource.name,
  description: resource.description,
  category: resource.category,
  quantity: resource.quantity,
  status: resource.status,
  featured: resource.featured,
});

/**
 * Create/edit form state. The form is remounted per dialog opening (keyed by
 * resource), so initial values come straight from props — no syncing effect.
 */
export const useResourceForm = ({
  resource,
  onSaved,
  onSubmittingChange,
}: {
  resource?: Resource | undefined;
  onSaved: (saved: Resource) => void;
  onSubmittingChange?: ((isSubmitting: boolean) => void) | undefined;
}) => {
  const save = useSaveResource();
  const form = useForm<ResourceFormValues, unknown, ResourceFormOutput>({
    resolver: zodResolver(resourceFormSchema),
    defaultValues: resource ? toFormValues(resource) : emptyValues,
  });
  const submission = useFormSubmission({
    form,
    fields: [
      'name',
      'description',
      'category',
      'quantity',
      'status',
      'featured',
    ],
    submit: (input) => save.mutateAsync({ id: resource?.id, input }),
    onSuccess: onSaved,
    onSubmittingChange,
  });

  return { form, ...submission };
};
