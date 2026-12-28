import { useParams, type PathParam } from 'react-router-dom';

/** One value per `:param` of a route pattern. */
export type PathParams<TPattern extends string> = Record<
  PathParam<TPattern>,
  string | number
>;

/**
 * One URL segment. `encodeURIComponent` leaves dots alone, and "." or ".."
 * as a whole segment means "this folder" or "the parent" to URL parsers.
 */
const encodeSegment = (value: string): string =>
  /^\.{1,2}$/.test(value)
    ? value.replaceAll('.', '%2E')
    : encodeURIComponent(value);

/**
 * The address of a parameterized route:
 *
 *   buildPath(paths.itemDetail, { id: item.id }) // '/items/a%2Fb'
 *
 * The pattern's parameters are required by type and every value is encoded,
 * so ids from an API can never change which route a link opens.
 */
export const buildPath = <TPattern extends string>(
  pattern: TPattern,
  params: PathParams<TPattern>,
): string => {
  const values: Record<string, string | number> = params;
  return pattern.replaceAll(/:(\w+)/g, (_match, name: string) => {
    const value = String(values[name] ?? '');
    if (value === '') {
      throw new Error(`buildPath: "${pattern}" needs a value for :${name}.`);
    }
    return encodeSegment(value);
  });
};

/**
 * The current route's parameters, decoded and named after its pattern, so
 * renaming one in paths.ts is a type error here. Values come from the URL:
 * any text is possible, and only the server knows whether a record exists.
 */
export const usePathParams = <TPattern extends string>(
  pattern: TPattern,
): Record<PathParam<TPattern>, string> => {
  const params: Record<string, string | undefined> = useParams();
  const read: Record<string, string> = {};
  for (const [, name = ''] of pattern.matchAll(/:(\w+)/g)) {
    const value = params[name];
    if (value === undefined) {
      throw new Error(
        `usePathParams: the current route has no :${name}. Use it in the page registered at "${pattern}".`,
      );
    }
    read[name] = value;
  }
  return read;
};
