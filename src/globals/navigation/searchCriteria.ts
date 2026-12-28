import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import { useOwnLocation } from './ownLocation';

/**
 * One value kept in the URL. `read` accepts anything (URLs are user input)
 * and falls back to the default; `write` returns null for the default, which
 * then stays out of the address.
 */
export type SearchParam<TValue> = {
  read: (raw: string | null) => TValue;
  write: (value: TValue) => string | null;
};

/** Free text, e.g. a search term. */
export const textParam = (maxLength = 100): SearchParam<string> => ({
  read: (raw) => (raw ?? '').trim().slice(0, maxLength),
  write: (value) => value.trim().slice(0, maxLength) || null,
});

/** One of a fixed list, e.g. a filter or a sort order. */
export const choiceParam = <const TChoice extends string>(
  choices: readonly TChoice[],
  fallback: NoInfer<TChoice>,
): SearchParam<TChoice> => ({
  read: (raw) => choices.find((choice) => choice === raw) ?? fallback,
  write: (value) => (value === fallback ? null : value),
});

/** A sort order. The same shape as DataTable's `sort`. */
export type SortOrder<TKey extends string> = {
  key: TKey;
  direction: 'asc' | 'desc';
};

/** `name` or `-name` (descending): the order's text form, also for APIs. */
export const formatSort = <TKey extends string>({
  key,
  direction,
}: SortOrder<TKey>): string => `${direction === 'desc' ? '-' : ''}${key}`;

/** A sort order, written as `?sort=name` or `?sort=-name` (descending). */
export const sortParam = <const TKey extends string>(
  keys: readonly TKey[],
  fallback: SortOrder<NoInfer<TKey>>,
): SearchParam<SortOrder<TKey>> => ({
  read: (raw) => {
    const direction = raw?.startsWith('-') ? 'desc' : 'asc';
    const name = direction === 'desc' ? raw?.slice(1) : raw;
    const key = keys.find((candidate) => candidate === name);
    return key === undefined ? fallback : { key, direction };
  },
  write: (value) => {
    const text = formatSort(value);
    return text === formatSort(fallback) ? null : text;
  },
});

/** A page number, from 1. */
export const pageParam = (): SearchParam<number> => ({
  read: (raw) => (raw !== null && /^[1-9]\d{0,5}$/.test(raw) ? Number(raw) : 1),
  write: (value) => (value > 1 ? String(value) : null),
});

export type SearchDefinition<TCriteria> = {
  readonly [TKey in keyof TCriteria]: SearchParam<TCriteria[TKey]>;
};

export const readCriteria = <TCriteria extends object>(
  definition: SearchDefinition<TCriteria>,
  params: URLSearchParams,
): TCriteria => {
  const criteria: Partial<TCriteria> = {};
  for (const key in definition) {
    criteria[key] = definition[key].read(params.get(key));
  }
  return criteria as TCriteria;
};

/** The same address with these criteria; other parameters are kept. */
export const writeCriteria = <TCriteria extends object>(
  definition: SearchDefinition<TCriteria>,
  params: URLSearchParams,
  criteria: TCriteria,
): URLSearchParams => {
  const next = new URLSearchParams(params);
  for (const key in definition) {
    const value = definition[key].write(criteria[key]);
    if (value === null) next.delete(key);
    else next.set(key, value);
  }
  return next;
};

/**
 * List criteria (search, filters, sort, page) that live in the URL, so a
 * view can be linked, reloaded and left with Back:
 *
 *   const { criteria, setCriteria } = useSearchCriteria(itemSearch);
 *   setCriteria({ status: 'active' });            // new history entry
 *   setCriteria({ q: term }, { replace: true });  // typing: no new entry
 *
 * - Changing any criterion starts again at page 1.
 * - Unknown or invalid values read as the default and are cleaned from the
 *   address; parameters this page does not own are kept.
 * - The page keeps its own criteria while it animates out: by then the
 *   router already points at the next page.
 */
export const useSearchCriteria = <TCriteria extends object>(
  definition: SearchDefinition<TCriteria>,
) => {
  const { location, isCurrent } = useOwnLocation();
  const [, setSearchParams] = useSearchParams();

  const { search } = location;
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const criteria = useMemo(
    () => readCriteria(definition, params),
    [definition, params],
  );

  const isCanonical = useMemo(() => {
    const canonical = writeCriteria(definition, params, criteria);
    return Object.keys(definition).every(
      (key) => canonical.getAll(key).join() === params.getAll(key).join(),
    );
  }, [definition, params, criteria]);
  useEffect(() => {
    if (isCanonical || !isCurrent) return;
    setSearchParams(
      (current) =>
        writeCriteria(definition, current, readCriteria(definition, current)),
      { replace: true },
    );
  }, [isCanonical, isCurrent, definition, setSearchParams]);

  const setCriteria = (
    patch: Partial<TCriteria>,
    { replace = false }: { replace?: boolean | undefined } = {},
  ) => {
    if (!isCurrent) return;
    setSearchParams(
      (current) => {
        const next = { ...readCriteria(definition, current), ...patch };
        if ('page' in definition && !('page' in patch)) {
          Object.assign(next, { page: 1 });
        }
        return writeCriteria(definition, current, next);
      },
      { replace },
    );
  };

  return { criteria, setCriteria };
};
