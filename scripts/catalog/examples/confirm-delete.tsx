import { useState } from 'react';

import { getWriteErrorMessageKey } from 'api/http';
import { useConfirmedWrite } from 'api/writes';
import { Button } from 'components/Button';
import { ConfirmDialog } from 'components/ConfirmDialog';
import { useToast } from 'components/Toast';
import { useI18n } from 'i18n/provider';

type Props = {
  id: string;
  /** Localized: t('items.delete.title', { name }), … */
  labels: { action: string; title: string; whatIsLost: string; done: string };
  deleteItem: (id: string) => Promise<void>;
  /** The list's heading, say: this button leaves with its row. */
  focusAfter: () => HTMLElement | null;
};

export const DeleteItem = ({ id, labels, deleteItem, focusAfter }: Props) => {
  const { t } = useI18n();
  const { showToast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const remove = useConfirmedWrite({
    mutationFn: deleteItem,
    refresh: [['items', 'list']],
  });

  return (
    <>
      <Button
        isCompact
        size="small"
        variant="quiet"
        label={labels.action}
        onClick={() => {
          remove.reset();
          setIsOpen(true);
        }}
      />
      <ConfirmDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title={labels.title}
        description={labels.whatIsLost}
        confirmLabel={labels.action}
        isPending={remove.isPending}
        error={
          remove.error ? t(getWriteErrorMessageKey(remove.error)) : undefined
        }
        onConfirm={() =>
          remove.mutate(id, {
            onSuccess: () => {
              setIsOpen(false);
              showToast({ title: labels.done });
            },
          })
        }
        fallbackFocus={focusAfter}
      />
    </>
  );
};
