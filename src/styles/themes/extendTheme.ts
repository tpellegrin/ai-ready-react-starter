import type { Theme } from './types';

/** Any part of an object, at any depth. */
type Changes<TValue> = {
  [TKey in keyof TValue]?:
    | (TValue[TKey] extends object ? Changes<TValue[TKey]> : TValue[TKey])
    | undefined;
};
export type ThemeChanges = Changes<Theme>;

const isObject = (value: unknown): value is object =>
  typeof value === 'object' && value !== null;

const merge = <TValue extends object>(
  source: TValue,
  changes: Changes<TValue>,
): TValue => {
  const result = { ...source };
  for (const key in changes) {
    const change: unknown = changes[key];
    if (change === undefined) continue;
    const current: unknown = source[key];
    result[key] = (
      isObject(current) && isObject(change) ? merge(current, change) : change
    ) as TValue[typeof key];
  }
  return result;
};

/** A theme with some of its values changed; everything else stays. */
export const extendTheme = (theme: Theme, changes: ThemeChanges): Theme =>
  merge(theme, changes);
