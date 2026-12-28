// @ts-check
import { parseArgs } from 'node:util';

/**
 * The options of a command. What it does not know is answered in two lines
 * and with exit code 2, like every invalid command, instead of a stack trace.
 *
 * @template {import('node:util').ParseArgsConfig} T
 * @param {string} command  as in its other messages: "verify"
 * @param {T} config
 * @returns {ReturnType<typeof parseArgs<T>>}
 */
export const readOptions = (command, config) => {
  try {
    return parseArgs(config);
  } catch (error) {
    const [problem] = (
      error instanceof Error ? error.message : String(error)
    ).split('. To specify');
    const known = Object.entries(config.options ?? {}).map(
      ([name, { type }]) => `--${name}${type === 'string' ? ' <value>' : ''}`,
    );
    console.error(`[${command}] ${problem}.\nOptions: ${known.join(', ')}`);
    process.exit(2);
  }
};
