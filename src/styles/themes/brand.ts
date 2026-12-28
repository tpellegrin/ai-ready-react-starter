import { base } from './base';
import { extendTheme } from './extendTheme';

/**
 * This product's look. The app, the tests and Storybook all use it. List
 * only what differs from the base theme, e.g.
 *
 *   extendTheme(base, {
 *     colors: { action: { primary: '#0B3B36', onPrimary: '#FFFFFF' } },
 *     borderRadii: { button: '6px', control: '6px' },
 *   });
 *
 * `brand.test.ts` checks the contrast of the result.
 */
export const brand = extendTheme(base, {});
