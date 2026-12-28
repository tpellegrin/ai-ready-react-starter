import type { __Entity__ } from '../model';

const createFixtures = (): __Entity__[] => [
  {
    id: '__feature_path__-02',
    name: 'signed-agreement.pdf',
    size: 184_320,
    uploadedAt: '2026-03-12T14:05:00.000Z',
  },
  {
    id: '__feature_path__-01',
    name: 'site-photo.jpeg',
    size: 2_457_600,
    uploadedAt: '2026-03-11T09:30:00.000Z',
  },
];

// gen:child-start
let files = new Map<string, __Entity__[]>();
// gen:child-end
// gen:alone-start
let files = createFixtures();
// gen:alone-end
let created = 0;

/** What the pretend server has stored (reset between tests). */
export const __entity__Db = {
  reset() {
    // gen:child-start
    files = new Map();
    // gen:child-end
    // gen:alone-start
    files = createFixtures();
    // gen:alone-end
    created = 0;
  },
  // gen:child-start
  /** Every record starts with the same two files. */
  list: (parentId: string) => files.get(parentId) ?? createFixtures(),
  add(parentId: string, { name, size }: File): __Entity__ {
  // gen:child-end
  // gen:alone-start
  list: () => files,
  add({ name, size }: File): __Entity__ {
  // gen:alone-end
    created += 1;
    const file = {
      id: `__feature_path__-new-${created}`,
      name,
      size,
      uploadedAt: new Date(Date.UTC(2026, 5, 1, 12, 0, created)).toISOString(),
    };
    // gen:child-start
    files.set(parentId, [file, ...__entity__Db.list(parentId)]);
    // gen:child-end
    // gen:alone-start
    files = [file, ...files];
    // gen:alone-end
    return file;
  },
};
