import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { isApiError } from './http';
import { useConfirmedWrite } from './writes';

type Upload<TResult> = {
  /**
   * Sends one file: `apiClient.request` with `body: toFormData({ … })`, this
   * `signal`, and a `timeoutMs` that suits large files on slow connections.
   */
  upload: (file: File, signal: AbortSignal) => Promise<TResult>;
  /** As in useConfirmedWrite. */
  reconcile?:
    | ((queryClient: QueryClient, result: TResult, file: File) => void)
    | undefined;
  /** As in useConfirmedWrite. */
  refresh?: readonly QueryKey[] | undefined;
};

/**
 * One file on its way to the server: start, cancel, try again.
 *
 * - The file stays known after a failure, so "Try again" needs no second
 *   trip through the file picker.
 * - Leaving the screen cancels. A cancelled upload may have arrived already:
 *   the affected reads refresh, and what the server has is what counts.
 * - There is no progress in percent: `fetch` does not report how much of a
 *   body was sent. Show that it is running, not a made-up number.
 */
export const useUpload = <TResult>({
  upload,
  reconcile,
  refresh,
}: Upload<TResult>) => {
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);

  const { mutate, reset, isPending, error, variables } = useConfirmedWrite<
    TResult,
    File
  >({
    mutationFn: (file) => {
      const controller = new AbortController();
      running.current = controller;
      return upload(file, controller.signal);
    },
    reconcile,
    refresh,
  });
  const isCancelled = isApiError(error) && error.kind === 'aborted';
  const failure = isCancelled ? null : error;

  return {
    /** The file that is being sent, or that failed. */
    file: isPending || failure ? (variables ?? null) : null,
    isUploading: isPending,
    /** Why it failed; null after a cancellation. */
    error: failure,
    /** Sends a file. Ignored while another one is on its way. */
    start: (file: File) => {
      if (!isPending) mutate(file);
    },
    retry: () => {
      if (failure && variables) mutate(variables);
    },
    cancel: () => running.current?.abort(),
    /** Forgets a failed file. */
    dismiss: reset,
  };
};
