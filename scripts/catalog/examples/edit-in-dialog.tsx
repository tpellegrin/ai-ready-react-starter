import { useState } from 'react';

import { Button } from 'components/Button';
import { Dialog } from 'components/Dialog';

// Your form: pnpm catalog --task form
import { ItemForm, type ItemInput } from './form';

type Props = {
  item: ItemInput;
  /** Localized: t('items.form.edit'), t('items.form.editTitle'), … */
  labels: {
    action: string;
    title: string;
    fields: Record<keyof ItemInput, string>;
  };
  /** useSaveItem().mutateAsync, see api/writes. */
  save: (input: ItemInput) => Promise<{ id: string }>;
};

/** The form mounts with the dialog, so it always starts from what is stored. */
export const EditItem = ({ item, labels, save }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const close = () => setIsOpen(false);

  return (
    <>
      <Button isCompact label={labels.action} onClick={() => setIsOpen(true)} />
      <Dialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title={labels.title}
        isBusy={isSaving}
        closeOnOutsideClick={false}
      >
        <ItemForm
          initial={item}
          labels={labels.fields}
          save={save}
          onSaved={close}
          onCancel={close}
          onSubmittingChange={setIsSaving}
        />
      </Dialog>
    </>
  );
};
