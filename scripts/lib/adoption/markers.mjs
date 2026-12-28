// @ts-check
/**
 * Marker regions: the parts of shared files that belong to a removable group
 * (starter.manifest.json).
 *
 *   // starter:demo-start          lines removed with the group...
 *   // starter:demo-else           ...optionally followed by commented-out
 *   // replacement();              lines that are uncommented instead
 *   // starter:demo-end
 *
 * `#` comments work the same (YAML, .env), JSX uses `{/* … *\/}` without an
 * else branch, and Markdown whole-line HTML comments, so prose can talk about
 * markers in backticks. Regions may be nested, never overlap. Pure text
 * functions; scripts/lib/adoption/plan.mjs decides what happens to a region.
 *
 * Generator templates use the same syntax with the prefix `gen:` for the
 * parts of a pattern that are optional (scripts/generators/feature.mjs).
 */

/** Marker lines: a comment and nothing else. `starter:gen` is not one. */
const CODE_MARKERS = {
  starter: /^\s*(?:(\/\/|#)|\{\/\*|\/\*)\s*starter:([a-z]+)-(start|else|end)\b/,
  gen: /^\s*(?:(\/\/|#)|\{\/\*|\/\*)\s*gen:([a-z]+)-(start|else|end)\b/,
};
const MARKDOWN_MARKER = /^\s*<!--\s*starter:([a-z]+)-(start|end)\s*-->\s*$/;

/**
 * @typedef {{ line: number, message: string }} MarkerProblem
 * @typedef {'remove' | 'keep' | 'leave'} Decision
 * @typedef {{
 *   group: string, start: number, else: number | null, end: number,
 *   comment: string, children: Region[],
 * }} Region  zero-based line indexes of its marker lines
 */

/**
 * Finds the regions of a file, with every structural problem.
 * @param {string} text
 * @param {{ markdown?: boolean, prefix?: 'starter' | 'gen' }} [options]
 * @returns {{ regions: Region[], problems: MarkerProblem[] }}
 */
export const parseRegions = (
  text,
  { markdown = false, prefix = 'starter' } = {},
) => {
  /** @type {Region[]} */
  const regions = [];
  /** @type {MarkerProblem[]} */
  const problems = [];
  /** @type {Region[]} */
  const open = [];
  text.split('\n').forEach((line, index) => {
    const match = (markdown ? MARKDOWN_MARKER : CODE_MARKERS[prefix]).exec(
      line,
    );
    if (!match) return;
    const [comment, group = '', phase] = markdown
      ? ['', match[1], match[2]]
      : [match[1] ?? '', match[2], match[3]];
    const at = index + 1;
    const current = open.at(-1);
    if (phase === 'start') {
      if (current?.else !== undefined && current.else !== null) {
        problems.push({
          line: at,
          message: `a region cannot start inside the else branch of "${current.group}" (line ${current.else + 1})`,
        });
      }
      open.push({
        group,
        start: index,
        else: null,
        end: index,
        comment: comment ?? '',
        children: [],
      });
      return;
    }
    if (!current || current.group !== group) {
      problems.push({
        line: at,
        message: current
          ? `"${group}-${phase}" inside the "${current.group}" region opened at line ${current.start + 1}: regions may be nested but not overlap`
          : `"${group}-${phase}" without a matching start`,
      });
      return;
    }
    if (phase === 'else') {
      if (!current.comment) {
        problems.push({
          line: at,
          message: 'else branches need // or # comments',
        });
      } else if (current.else !== null) {
        problems.push({
          line: at,
          message: `a second else branch in the region opened at line ${current.start + 1}`,
        });
      }
      current.else = index;
      return;
    }
    current.end = index;
    open.pop();
    (open.at(-1)?.children ?? regions).push(current);
  });
  for (const region of open) {
    problems.push({
      line: region.start + 1,
      message: `the "${region.group}" region opened here is never closed`,
    });
  }
  return { regions, problems };
};

/** Every region, outer ones first. @param {Region[]} regions @returns {Region[]} */
export const flattenRegions = (regions) =>
  regions.flatMap((region) => [region, ...flattenRegions(region.children)]);

/**
 * A region's own text, without its marker lines: what is there now (`main`)
 * and the commented alternative that replaces it (`alternative`).
 * @param {string} text
 * @param {Region} region
 */
export const regionContent = (text, region) => {
  const lines = text.split('\n');
  return {
    main: lines.slice(region.start + 1, region.else ?? region.end).join('\n'),
    alternative:
      region.else === null
        ? ''
        : lines.slice(region.else + 1, region.end).join('\n'),
  };
};

/**
 * Applies a decision to every region:
 *
 * - `remove`: the lines go; else lines are uncommented in their place.
 * - `keep`: only the marker lines (and an else branch) go.
 * - `leave`: nothing changes.
 *
 * @param {string} text
 * @param {(group: string) => Decision} decide
 * @param {{ markdown?: boolean, prefix?: 'starter' | 'gen' }} [options]
 * @returns {{ text: string, applied: Array<{ region: Region, decision: 'remove' | 'keep' }>, problems: MarkerProblem[] }}
 */
export const resolveRegions = (text, decide, options = {}) => {
  const { regions, problems } = parseRegions(text, options);
  const lines = text.split('\n');
  /** @type {Array<{ region: Region, decision: 'remove' | 'keep' }>} */
  const applied = [];
  if (problems.length) return { text, applied, problems };

  /** @param {Region[]} siblings @param {number} from @param {number} to @returns {string[]} */
  const render = (siblings, from, to) => {
    /** @type {string[]} */
    const output = [];
    let cursor = from;
    for (const region of siblings) {
      output.push(...lines.slice(cursor, region.start));
      cursor = region.end + 1;
      const decision = decide(region.group);
      const mainEnd = region.else ?? region.end;
      const main = () => render(region.children, region.start + 1, mainEnd);
      if (decision === 'leave') {
        output.push(
          lines[region.start] ?? '',
          ...main(),
          ...lines.slice(mainEnd, region.end + 1),
        );
        continue;
      }
      applied.push({ region, decision });
      if (decision === 'keep') {
        output.push(...main());
      } else if (region.else !== null) {
        for (let i = region.else + 1; i < region.end; i += 1) {
          const line = lines[i] ?? '';
          const commented = new RegExp(`^(\\s*)${region.comment} ?`).exec(line);
          if (commented) {
            output.push(line.replace(commented[0], commented[1] ?? ''));
          } else if (line.trim()) {
            problems.push({
              line: i + 1,
              message: `else-branch lines must be commented with "${region.comment}"`,
            });
          }
        }
      }
    }
    output.push(...lines.slice(cursor, to));
    return output;
  };
  const rendered = render(regions, 0, lines.length).join('\n');
  return { text: problems.length ? text : rendered, applied, problems };
};
