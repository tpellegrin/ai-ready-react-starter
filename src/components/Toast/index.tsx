import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';

import { runDetached } from 'utils/async';

import type {
  ActiveToast,
  ToasterProps,
  ToastContextValue,
  ToastOptions,
} from './types';

type Toasts = ToastContextValue & {
  /** Loads what draws the toasts. */
  prepare: () => void;
};
const ToastContext = createContext<Toasts | null>(null);

/**
 * Transient confirmations (e.g. "Saved"). Announced politely (errors
 * assertively) through the Radix live region; F8 focuses the region. Keep
 * important errors inline too: toasts disappear.
 *
 * Drawing them takes 12 kB of code that no page needs to start: it loads
 * with the first component that can show one (useToast).
 */
export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toasts, setToasts] = useState<ActiveToast[]>([]);
  const nextId = useRef(0);
  const [Toaster, setToaster] = useState<ComponentType<ToasterProps> | null>(
    null,
  );

  const prepare = useCallback(() => {
    // The browser keeps the module; after a failure this asks again.
    runDetached(
      import('./Toaster').then((module) => setToaster(() => module.Toaster)),
    );
  }, []);

  const showToast = useCallback(
    ({ title, description, tone = 'success' }: ToastOptions) => {
      nextId.current += 1;
      const toast = { id: nextId.current, title, description, tone };
      setToasts((current) => [...current, toast]);
      prepare();
    },
    [prepare],
  );

  const value = useMemo(() => ({ showToast, prepare }), [showToast, prepare]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {Toaster ? (
        <Toaster
          toasts={toasts}
          onDismiss={(id) =>
            setToasts((current) => current.filter((toast) => toast.id !== id))
          }
        />
      ) : null}
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextValue => {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  const { prepare } = context;
  useEffect(prepare, [prepare]);
  return context;
};

export type { ToastOptions, ToastTone } from './types';
