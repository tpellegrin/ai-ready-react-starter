import {
  ToastDescription,
  ToastProvider as RadixToastProvider,
  ToastTitle,
} from '@radix-ui/react-toast';

import { Text } from 'components/Text';
import { useI18n } from 'i18n/provider';

import { _ToastClose, _ToastRoot, _ToastText, _ToastViewport } from './styles';
import type { ToasterProps } from './types';

/** Everything a visitor needs only once there is something to say. */
export const Toaster = ({ toasts, onDismiss }: ToasterProps) => {
  const { t } = useI18n();
  return (
    <RadixToastProvider duration={5000} label={t('common.notifications.item')}>
      {toasts.map((toast) => (
        <_ToastRoot
          key={toast.id}
          $tone={toast.tone}
          type={toast.tone === 'error' ? 'foreground' : 'background'}
          onOpenChange={(open) => {
            if (!open) onDismiss(toast.id);
          }}
        >
          <_ToastText>
            <ToastTitle asChild>
              <Text variant="bodyMdBold">{toast.title}</Text>
            </ToastTitle>
            {toast.description ? (
              <ToastDescription asChild>
                <Text>{toast.description}</Text>
              </ToastDescription>
            ) : null}
          </_ToastText>
          <_ToastClose aria-label={t('common.actions.dismiss')}>
            <span aria-hidden="true">×</span>
          </_ToastClose>
        </_ToastRoot>
      ))}
      <_ToastViewport label={t('common.notifications.region')} />
    </RadixToastProvider>
  );
};
