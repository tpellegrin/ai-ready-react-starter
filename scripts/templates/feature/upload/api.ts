import { apiClient } from 'api/client';
import { toFormData } from 'api/http';

import { __entity__ListSchema, __entity__Schema } from './model';

// gen:child-start
/** The files of one record. */
const path = (parentId: string) =>
  `/__parent__/${encodeURIComponent(parentId)}/__feature_path__`;
// gen:child-end
// gen:alone-start
const path = '/__feature_path__';
// gen:alone-end

/** GET: the files that are there, newest first. */
export const fetch__Feature__ = (
  // gen:child-start
  parentId: string,
  // gen:child-end
  signal: AbortSignal,
) =>
  apiClient.request({
    // gen:child-start
    path: path(parentId),
    // gen:child-end
    // gen:alone-start
    path,
    // gen:alone-end
    schema: __entity__ListSchema,
    signal,
  });

/** POST as multipart/form-data, the file in `file`: the stored file. */
export const upload__Entity__ = (
  // gen:child-start
  parentId: string,
  // gen:child-end
  file: File,
  signal: AbortSignal,
) =>
  apiClient.request({
    method: 'POST',
    // gen:child-start
    path: path(parentId),
    // gen:child-end
    // gen:alone-start
    path,
    // gen:alone-end
    body: toFormData({ file }),
    schema: __entity__Schema,
    signal,
    // Large files on slow connections: more than the client's 15 seconds.
    timeoutMs: 5 * 60_000,
  });
