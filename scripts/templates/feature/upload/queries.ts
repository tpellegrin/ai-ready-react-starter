import { queryOptions } from '@tanstack/react-query';

import { useUpload } from 'api/uploads';

import { fetch__Feature__, upload__Entity__ } from './api';

export const __entity__Keys = {
  all: ['__feature__'] as const,
  // gen:child-start
  list: (parentId: string) => [...__entity__Keys.all, parentId] as const,
  // gen:child-end
  // gen:alone-start
  list: () => [...__entity__Keys.all, 'list'] as const,
  // gen:alone-end
};

// gen:child-start
export const __feature__Query = (parentId: string) =>
  queryOptions({
    queryKey: __entity__Keys.list(parentId),
    queryFn: ({ signal }) => fetch__Feature__(parentId, signal),
  });
// gen:child-end
// gen:alone-start
export const __feature__Query = () =>
  queryOptions({
    queryKey: __entity__Keys.list(),
    queryFn: ({ signal }) => fetch__Feature__(signal),
  });
// gen:alone-end

/** Sends one file and shows it in the list as soon as the server has it. */
export const use__Entity__Upload = (
  // gen:child-start
  parentId: string,
  // gen:child-end
) =>
  useUpload({
    // gen:child-start
    upload: (file, signal) => upload__Entity__(parentId, file, signal),
    reconcile: (queryClient, stored) =>
      queryClient.setQueryData(__feature__Query(parentId).queryKey, (files) =>
    // gen:child-end
    // gen:alone-start
    upload: upload__Entity__,
    reconcile: (queryClient, stored) =>
      queryClient.setQueryData(__feature__Query().queryKey, (files) =>
    // gen:alone-end
        files
          ? [stored, ...files.filter(({ id }) => id !== stored.id)]
          : undefined,
      ),
    // gen:child-start
    refresh: [__entity__Keys.list(parentId)],
    // gen:child-end
    // gen:alone-start
    refresh: [__entity__Keys.all],
    // gen:alone-end
  });
