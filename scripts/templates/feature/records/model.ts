import { z } from 'zod';

import {
  choiceParam,
  pageParam,
  sortParam,
  textParam,
  type SearchDefinition,
  type SortOrder,
} from 'globals/navigation/searchCriteria';

export const __ENTITY___STATUSES = ['active', 'archived'] as const;
export type __Entity__Status = (typeof __ENTITY___STATUSES)[number];

/**
 * Response contract for one record; every API response is parsed with it.
 * To add a field, start here and follow the type errors, then give it a
 * column, a row on the record page or an input, and its copy.
 */
export const __entity__Schema = z.object({
  id: z.string().min(1),
  name: z.string(),
  status: z.enum(__ENTITY___STATUSES),
  updatedAt: z.iso.datetime(),
});
export type __Entity__ = z.infer<typeof __entity__Schema>;

/** One page of the list, and how many records match on all pages. */
export const __entity__PageSchema = z.object({
  items: z.array(__entity__Schema),
  total: z.number().int().nonnegative(),
});
export type __Entity__Page = z.infer<typeof __entity__PageSchema>;

/** Records per page, sent with every list request. */
export const PAGE_SIZE = 10;

export const __ENTITY___SORT_KEYS = ['name', 'updatedAt'] as const;
export type __Entity__SortKey = (typeof __ENTITY___SORT_KEYS)[number];

export const __ENTITY___STATUS_FILTERS = ['all', ...__ENTITY___STATUSES] as const;

/** What the list shows. The page keeps it in its address (useSearchCriteria). */
export type __Entity__Criteria = {
  q: string;
  status: (typeof __ENTITY___STATUS_FILTERS)[number];
  sort: SortOrder<__Entity__SortKey>;
  page: number;
};
export const __entity__Search: SearchDefinition<__Entity__Criteria> = {
  q: textParam(),
  status: choiceParam(__ENTITY___STATUS_FILTERS, 'all'),
  sort: sortParam(__ENTITY___SORT_KEYS, { key: 'updatedAt', direction: 'desc' }),
  page: pageParam(),
};
// gen:write-start

/**
 * Form rules. Messages are error codes, translated at render time
 * (src/forms/messages.ts); the server may answer with the same codes.
 */
export const __entity__FormSchema = z.object({
  name: z.string().trim().min(1, 'required').max(80, 'tooLong'),
  status: z.enum(__ENTITY___STATUSES, 'invalid'),
});
export type __Entity__FormValues = z.input<typeof __entity__FormSchema>;
/** Request body for create and update. */
export type __Entity__Input = z.output<typeof __entity__FormSchema>;
// gen:write-end
