// @ts-check
/**
 * Content fingerprints for the ownership proof (starter.baseline.json).
 * Text is compared without what a formatter decides (whitespace, quote style,
 * semicolons, trailing commas), so a reformatted file is still the starter's
 * file, on any platform's line endings; any other difference is an edit.
 * Binary content is compared byte for byte.
 */
import { createHash } from 'node:crypto';

/** @param {string} text */
const withoutFormatting = (text) =>
  text
    .replace(/[\s;]+/g, '')
    .replace(/["']/g, "'")
    .replace(/,(?=[)\]}])/g, '');

/** @param {Buffer | string} content */
export const fingerprint = (content) => {
  const binary = typeof content !== 'string' && content.includes(0);
  return createHash('sha256')
    .update(binary ? content : withoutFormatting(content.toString()))
    .digest('hex')
    .slice(0, 16);
};
