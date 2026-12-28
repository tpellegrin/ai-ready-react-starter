/** @vitest-environment jsdom */
import { useQuery, type QueryClient } from '@tanstack/react-query';
import { act, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { z } from 'zod';

import { server } from 'mocks/node';
import { createTestQueryClient, renderWithProviders } from 'test/utils';

import { apiClient } from './client';
import { resetSessionCache } from './queryClient';
import { describeQuery } from './queryView';
import { forgetWhenUnused, useConfirmedWrite } from './writes';

const noteSchema = z.object({ id: z.string(), text: z.string() });
type Note = z.infer<typeof noteSchema>;
const listSchema = z.array(noteSchema);

const notesKey = ['notes'];
const useNotes = () =>
  useQuery({
    queryKey: notesKey,
    queryFn: ({ signal }) =>
      apiClient.request({ path: '/notes', schema: listSchema, signal }),
  });
const createNote = (text: string) =>
  apiClient.request({
    method: 'POST',
    path: '/notes',
    body: { text },
    schema: noteSchema,
  });

const NotesScreen = () => {
  const list = useNotes();
  const view = describeQuery(list);
  const create = useConfirmedWrite({
    mutationFn: createNote,
    reconcile: (client: QueryClient, saved: Note) =>
      client.setQueryData<Note[]>(notesKey, (notes) =>
        notes ? [...notes, saved] : notes,
      ),
    refresh: [notesKey],
  });
  return (
    <>
      <button type="button" onClick={() => create.mutate('Second')}>
        Add
      </button>
      <p>write: {create.status}</p>
      <p>read: {view.status}</p>
      {view.status === 'ready' ? (
        <>
          <ul>
            {view.data.map((note) => (
              <li key={note.id}>{note.text}</li>
            ))}
          </ul>
          {view.refreshError ? (
            <button
              type="button"
              onClick={() => {
                list.refetch().catch(() => undefined);
              }}
            >
              Refresh
            </button>
          ) : null}
        </>
      ) : null}
    </>
  );
};

/** A server whose reads can be broken while its writes keep working. */
const startServer = () => {
  const state = {
    notes: [{ id: '1', text: 'First' }],
    posts: 0,
    readStatus: 200,
  };
  server.use(
    http.get('/api/notes', () =>
      state.readStatus === 200
        ? HttpResponse.json(state.notes)
        : new HttpResponse(null, { status: state.readStatus }),
    ),
    http.post('/api/notes', () => {
      state.posts += 1;
      const note = { id: String(state.notes.length + 1), text: 'Second' };
      state.notes.push(note);
      return HttpResponse.json(note, { status: 201 });
    }),
  );
  return state;
};

const items = () =>
  screen.getAllByRole('listitem').map((item) => item.textContent);

describe('useConfirmedWrite', () => {
  it('keeps a confirmed write confirmed when the reads after it fail, and recovers by reading only', async () => {
    const user = userEvent.setup();
    const backend = startServer();
    renderWithProviders(<NotesScreen />);
    expect(await screen.findByText('First')).toBeInTheDocument();

    backend.readStatus = 500;
    await user.click(screen.getByRole('button', { name: 'Add' }));

    // Saved, and its confirmed result is on screen next to the old data.
    expect(await screen.findByText('write: success')).toBeInTheDocument();
    expect(items()).toEqual(['First', 'Second']);
    // The failed read is reported as such, not as a failed save.
    const refresh = await screen.findByRole('button', { name: 'Refresh' });
    expect(screen.getByText('read: ready')).toBeInTheDocument();

    backend.readStatus = 200;
    await user.click(refresh);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Refresh' })).toBeNull(),
    );
    expect(items()).toEqual(['First', 'Second']);
    expect(backend.posts).toBe(1);
  });

  it('does not wait for the reads it triggers', async () => {
    const backend = startServer();
    const client = createTestQueryClient();
    renderWithProviders(<NotesScreen />, { client });
    await screen.findByText('First');
    server.use(
      http.get('/api/notes', async () => {
        await delay('infinite');
        return HttpResponse.json([]);
      }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('write: success')).toBeInTheDocument();
    expect(client.isFetching({ queryKey: notesKey })).toBe(1);
    expect(backend.posts).toBe(1);
  });

  it('hides cached content once the server refuses access to it', async () => {
    const user = userEvent.setup();
    const backend = startServer();
    renderWithProviders(<NotesScreen />);
    await screen.findByText('First');
    backend.readStatus = 403;
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('read: error')).toBeInTheDocument();
    expect(screen.queryByText('First')).toBeNull();
  });

  const render = () => {
    const client = createTestQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    return { client, wrapper };
  };

  it('drops a result that arrives after the session changed', async () => {
    startServer();
    const { client, wrapper } = render();
    const reconcile = vi.fn();
    let release: (note: Note) => void = () => undefined;
    const { result } = renderHook(
      () =>
        useConfirmedWrite({
          mutationFn: () =>
            new Promise<Note>((resolve) => {
              release = resolve;
            }),
          reconcile,
        }),
      { wrapper },
    );
    act(() => result.current.mutate(undefined));
    await waitFor(() => expect(result.current.isPending).toBe(true));
    resetSessionCache(client);
    await act(async () => {
      release({ id: '9', text: 'Private to the previous user' });
      await Promise.resolve();
    });
    await waitFor(() => expect(client.isMutating()).toBe(0));
    expect(reconcile).not.toHaveBeenCalled();
    expect(client.getQueryCache().getAll()).toHaveLength(0);
  });

  it.each([
    ['a plain rejection', 422, false],
    ['a refusal because somebody else was faster', 409, true],
    ['a refusal because the record is gone', 404, true],
    // Saved, but the answer is not what the client can read.
    ['an answer that leaves the outcome unknown', 201, true],
  ])('after %s (%i): reads all of the feature again: %s', async (...given) => {
    const [, status, readsAgain] = given;
    startServer();
    server.use(
      http.post('/api/notes', () =>
        HttpResponse.json({ unexpected: true }, { status }),
      ),
    );
    const { client, wrapper } = render();
    const lists = ['notes', 'list'];
    const record = ['notes', 'record', '1'];
    for (const key of [lists, record, ['people']]) client.setQueryData(key, 1);
    const { result } = renderHook(
      () => useConfirmedWrite({ mutationFn: createNote, refresh: [lists] }),
      { wrapper },
    );
    await act(() => result.current.mutateAsync('x').catch(() => undefined));
    // Also the record that is open, not only the lists.
    const isOld = (key: string[]) => client.getQueryState(key)?.isInvalidated;
    expect([lists, record].map(isOld)).toEqual([readsAgain, readsAgain]);
    expect(isOld(['people'])).toBe(false);
  });

  it('does not turn a bug in reconcile into a failed write', async () => {
    startServer();
    const { wrapper } = render();
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { result } = renderHook(
      () =>
        useConfirmedWrite({
          mutationFn: createNote,
          reconcile: () => {
            throw new Error('bug');
          },
        }),
      { wrapper },
    );
    await act(() => result.current.mutateAsync('Second'));
    expect(result.current.isSuccess).toBe(true);
    expect(log).toHaveBeenCalledWith('[unexpected]', expect.any(Error));
  });
});

describe('forgetWhenUnused', () => {
  it('removes an unused query now, and a used one when its page unmounts', async () => {
    startServer();
    const client = createTestQueryClient();
    client.setQueryData(['note', '1'], { id: '1', text: 'First' });
    forgetWhenUnused(client, ['note', '1']);
    expect(client.getQueryData(['note', '1'])).toBeUndefined();
    forgetWhenUnused(client, ['note', 'never loaded']);

    const { unmount } = renderWithProviders(<NotesScreen />, { client });
    await screen.findByText('First');
    forgetWhenUnused(client, notesKey);
    // Still on screen (e.g. animating out): nothing disappears or refetches.
    expect(screen.getByText('First')).toBeInTheDocument();
    unmount();
    expect(client.getQueryData(notesKey)).toBeUndefined();
  });
});
