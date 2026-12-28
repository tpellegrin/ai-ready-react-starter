/** @vitest-environment jsdom */
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { z } from 'zod';

import { server } from 'mocks/node';
import { createTestQueryClient } from 'test/utils';

import { apiClient } from './client';
import { toFormData } from './http';
import { useUpload } from './uploads';

const FILES = '*/api/files';
const storedSchema = z.object({ id: z.string(), name: z.string() });
const listKey = ['files'];
const report = new File(['%PDF-1.7'], 'report.pdf', {
  type: 'application/pdf',
});

const setup = () => {
  const client = createTestQueryClient();
  const refresh = vi.spyOn(client, 'invalidateQueries');
  const onStored = vi.fn();
  const view = renderHook(
    () =>
      useUpload({
        upload: (file, signal) =>
          apiClient.request({
            method: 'POST',
            path: '/files',
            body: toFormData({ file }),
            schema: storedSchema,
            signal,
          }),
        reconcile: (_client, stored) => {
          onStored(stored);
        },
        refresh: [listKey],
      }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  return { ...view, onStored, refresh };
};

describe('useUpload', () => {
  it('sends the file as multipart and is ready for the next one', async () => {
    const received: unknown[] = [];
    let answer = () => {};
    const isAsked = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.post(FILES, async ({ request }) => {
        await isAsked;
        const file = (await request.formData()).get('file');
        received.push(
          file instanceof Blob
            ? [file.name, file.type, await file.text()]
            : file,
        );
        return HttpResponse.json({ id: '1', name: 'report.pdf' });
      }),
    );
    const { result, onStored, refresh } = setup();
    act(() => result.current.start(report));
    await waitFor(() => expect(result.current.isUploading).toBe(true));
    expect(result.current.file).toBe(report);

    answer();
    await waitFor(() => expect(result.current.isUploading).toBe(false));
    expect(received).toEqual([['report.pdf', 'application/pdf', '%PDF-1.7']]);
    expect(onStored.mock.calls).toEqual([[{ id: '1', name: 'report.pdf' }]]);
    expect(result.current).toMatchObject({ file: null, error: null });
    expect(refresh).toHaveBeenCalledWith({ queryKey: listKey });
  });

  it('keeps a file that failed, to send it again', async () => {
    let answers = 0;
    server.use(
      http.post(FILES, () => {
        answers += 1;
        return answers === 1
          ? HttpResponse.json({}, { status: 503 })
          : HttpResponse.json({ id: '1', name: 'report.pdf' });
      }),
    );
    const { result } = setup();
    act(() => result.current.start(report));
    await waitFor(() =>
      expect(result.current.error).toMatchObject({ status: 503 }),
    );
    expect(result.current.file).toBe(report);

    act(() => result.current.retry());
    await waitFor(() => expect(result.current.file).toBeNull());
    expect(answers).toBe(2);
  });

  it('stops when cancelled, without an error, and looks what arrived', async () => {
    let aborted = false;
    server.use(
      http.post(FILES, async ({ request }) => {
        request.signal.addEventListener('abort', () => {
          aborted = true;
        });
        await delay('infinite');
      }),
    );
    const { result, onStored, refresh } = setup();
    act(() => result.current.start(report));
    await waitFor(() => expect(result.current.isUploading).toBe(true));
    act(() => result.current.start(new File([], 'second.pdf')));
    act(() => result.current.cancel());
    await waitFor(() => expect(result.current.isUploading).toBe(false));
    expect(result.current).toMatchObject({ file: null, error: null });
    expect(onStored).not.toHaveBeenCalled();
    expect(refresh).toHaveBeenCalledWith({ queryKey: listKey });
    await waitFor(() => expect(aborted).toBe(true));
  });

  it('stops when the screen is left', async () => {
    let aborted = false;
    server.use(
      http.post(FILES, async ({ request }) => {
        request.signal.addEventListener('abort', () => {
          aborted = true;
        });
        await delay('infinite');
      }),
    );
    const { result, unmount } = setup();
    act(() => result.current.start(report));
    await waitFor(() => expect(result.current.isUploading).toBe(true));
    unmount();
    await waitFor(() => expect(aborted).toBe(true));
  });
});
