// gen:write-start
import { useState } from 'react';

// gen:delete-start
import { getWriteErrorMessageKey } from 'api/http';
import { ConfirmDialog } from 'components/ConfirmDialog';
// gen:delete-end
import { Dialog } from 'components/Dialog';
import { useToast } from 'components/Toast';
import { useI18n } from 'i18n/provider';
// gen:delete-start
import { runDetached } from 'utils/async';
// gen:delete-end

import type { __Entity__ } from '../../model';
// gen:delete-start
import { useDelete__Entity__ } from '../../queries';
// gen:delete-end
import { __Entity__Form } from '../__Entity__Form';

export type __Entity__Action =
  | { type: 'create' }
  // gen:delete-start
  | { type: 'delete'; record: __Entity__ }
  // gen:delete-end
  | { type: 'edit'; record: __Entity__ };

type Props = {
  /** What the user chose to do, or null. */
  action: __Entity__Action | null;
  onClose: () => void;
  // gen:delete-start
  onDeleted?: (() => void) | undefined;
  // gen:delete-end
  /** Focus target when the button that opened the dialog is gone. */
  fallbackFocus?: (() => HTMLElement | null) | undefined;
};

/** Everything that changes a record: the dialogs, requests and feedback. */
export const __Entity__Dialogs = ({
  action,
  onClose,
  // gen:delete-start
  onDeleted,
  // gen:delete-end
  fallbackFocus,
}: Props) => {
  const { t } = useI18n();
  const { showToast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const edited = action?.type === 'edit' ? action.record : undefined;
  const isFormOpen = action?.type === 'create' || action?.type === 'edit';
  // gen:delete-start

  const remove = useDelete__Entity__();
  const doomed = action?.type === 'delete' ? action.record : undefined;
  const confirmDelete = () => {
    if (!doomed) return;
    runDetached(
      remove.mutateAsync(doomed.id).then(() => {
        onClose();
        showToast({ title: t('__feature__.feedback.deleted') });
        onDeleted?.();
      }),
      // Explained in the dialog, which stays open to try again.
      () => undefined,
    );
  };
  // gen:delete-end

  return (
    <>
      <Dialog
        open={isFormOpen}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        title={t(
          edited ? '__feature__.form.editTitle' : '__feature__.form.createTitle',
        )}
        isBusy={isSaving}
        closeOnOutsideClick={false}
        fallbackFocus={fallbackFocus}
      >
        {isFormOpen ? (
          <__Entity__Form
            key={edited?.id ?? 'new'}
            record={edited}
            onCancel={onClose}
            onSubmittingChange={setIsSaving}
            onSaved={() => {
              onClose();
              showToast({
                title: t(
                  edited
                    ? '__feature__.feedback.updated'
                    : '__feature__.feedback.created',
                ),
              });
            }}
          />
        ) : null}
      </Dialog>
      {/* gen:delete-start */}

      <ConfirmDialog
        open={doomed !== undefined}
        onOpenChange={(open) => {
          if (open) return;
          remove.reset();
          onClose();
        }}
        title={t('__feature__.confirmDelete.title')}
        description={t('__feature__.confirmDelete.description', {
          name: doomed?.name ?? '',
        })}
        confirmLabel={t('__feature__.actions.delete')}
        isPending={remove.isPending}
        error={
          remove.isError ? t(getWriteErrorMessageKey(remove.error)) : undefined
        }
        onConfirm={confirmDelete}
        fallbackFocus={fallbackFocus}
      />
      {/* gen:delete-end */}
    </>
  );
};
// gen:write-end
