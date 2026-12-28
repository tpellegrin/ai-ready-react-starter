import {
  PAGE_SIZE,
  type __Entity__,
  // gen:write-start
  type __Entity__Input,
  // gen:write-end
  type __Entity__Page,
} from '../model';

import { __entity__Fixtures } from './fixtures';

let rows: __Entity__[] = [];
// gen:write-start
let sequence = 0;

/** A clock that only moves with writes, after every fixture. */
const timestamp = () =>
  new Date(Date.UTC(2026, 5, 1, 12, 0, sequence)).toISOString();
// gen:write-end

/** In-memory store behind the mock endpoints (reset between tests). */
export const __entity__Db = {
  reset() {
    rows = __entity__Fixtures.map((row) => ({ ...row }));
    // gen:write-start
    sequence = 0;
    // gen:write-end
  },
  /** Search, filter, sort and page: what the real API does. */
  page({
    q = '',
    status = null,
    sort = '-updatedAt',
    page = 1,
    pageSize = PAGE_SIZE,
  }: {
    q?: string;
    status?: string | null;
    sort?: string;
    page?: number;
    pageSize?: number;
  }): __Entity__Page {
    const term = q.trim().toLowerCase();
    const direction = sort.startsWith('-') ? -1 : 1;
    const key = sort.replace(/^-/, '') === 'name' ? 'name' : 'updatedAt';
    const matches = rows
      .filter((row) => !status || row.status === status)
      .filter((row) => row.name.toLowerCase().includes(term))
      .sort((a, b) => direction * a[key].localeCompare(b[key]));
    return {
      items: matches.slice((page - 1) * pageSize, page * pageSize),
      total: matches.length,
    };
  },
  find(id: string) {
    return rows.find((row) => row.id === id);
  },
  // gen:write-start
  isNameTaken(name: string, exceptId?: string) {
    const wanted = name.trim().toLowerCase();
    return rows.some(
      (row) => row.id !== exceptId && row.name.toLowerCase() === wanted,
    );
  },
  create(input: __Entity__Input): __Entity__ {
    sequence += 1;
    const row = {
      ...input,
      id: `__feature_path__-new-${sequence}`,
      updatedAt: timestamp(),
    };
    rows.push(row);
    return row;
  },
  update(id: string, input: __Entity__Input): __Entity__ {
    sequence += 1;
    const row = { ...input, id, updatedAt: timestamp() };
    rows = rows.map((current) => (current.id === id ? row : current));
    return row;
  },
  // gen:write-end
  // gen:delete-start
  remove(id: string) {
    const before = rows.length;
    rows = rows.filter((row) => row.id !== id);
    return rows.length < before;
  },
  // gen:delete-end
};

__entity__Db.reset();
