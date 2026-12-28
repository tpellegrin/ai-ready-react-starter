// @ts-check
/**
 * Plans for `pnpm gen <kind>` (scripts/gen.mjs). Each returns a Plan for
 * scripts/lib/generator.mjs, which validates and applies it. Generated code
 * follows the maintained examples: public components composed from existing
 * building blocks, `_<Owner><Part>` styled elements with theme tokens,
 * explicit exports, copy in every locale, tests or stories, routes in the
 * right group (lazy by default for pages).
 */
export { componentPlan } from './component.mjs';
export { featurePlan } from './feature.mjs';
export { flowPlan } from './flow.mjs';
export { viewPlan } from './view.mjs';
