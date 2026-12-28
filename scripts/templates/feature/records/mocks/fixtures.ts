import type { __Entity__ } from '../model';

/**
 * Deterministic seed data (fixed ids and timestamps): enough for several
 * pages. Replace it with a few realistic records.
 */
export const __entity__Fixtures: readonly __Entity__[] = Array.from(
  { length: 23 },
  (_, index) => {
    const number = String(index + 1).padStart(2, '0');
    return {
      id: `__feature_path__-${number}`,
      name: `__EntityTitle__ ${number}`,
      status: index % 4 === 3 ? 'archived' : 'active',
      updatedAt: `2026-03-${number}T09:30:00.000Z`,
    };
  },
);
