import { existsSync, realpathSync } from 'node:fs';

import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { msw } from 'msw/vite';
import { searchForWorkspaceRoot } from 'vite';
import { defineConfig, mergeConfig } from 'vitest/config';

import { createViteConfig } from './vite.config';

/**
 * Test projects (run one with `vitest --project <name>`):
 * - unit: jsdom component/integration tests in src/, and the examples that
 *   `pnpm catalog --task` hands out (`pnpm test:run`).
 * - storybook: every story rendered in real Chromium and WebKit, with its
 *   play function and an axe check that fails on violations
 *   (`pnpm test:storybook`).
 * - tooling: Node tests for the repository's own checks and generators
 *   (`*.test.mjs` files under scripts/, `pnpm test:tooling`).
 */
/**
 * The browser runner may only serve files under the project. pnpm's store
 * can live elsewhere behind a symlink (the adoption check's temporary copies
 * link to the checkout's), so allow it where it really is.
 */
const PNPM_STORE = 'node_modules/.pnpm';
const servedRoots = [
  searchForWorkspaceRoot(process.cwd()),
  ...(existsSync(PNPM_STORE) ? [realpathSync(PNPM_STORE)] : []),
];

export default defineConfig((env) =>
  mergeConfig(createViteConfig(env), {
    test: {
      projects: [
        {
          test: {
            name: 'tooling',
            environment: 'node',
            include: ['scripts/**/*.test.mjs'],
          },
        },
        {
          extends: true,
          test: {
            name: 'unit',
            environment: './src/test/vitest-environment.ts',
            globals: true,
            setupFiles: ['./src/test/setup.ts'],
            // Room for more than one wait (see asyncUtilTimeout in setup.ts).
            testTimeout: 20_000,
            include: [
              'src/**/*.test.{ts,tsx}',
              'scripts/catalog/examples/*.test.tsx',
            ],
          },
        },
        {
          extends: true,
          plugins: [
            storybookTest({ configDir: '.storybook' }),
            // Serves mockServiceWorker.js for stories that fetch.
            msw({ mode: 'worker-only' }),
          ],
          // Pre-bundle every runtime dependency stories load. Otherwise Vite
          // discovers them mid-run on a cold cache (CI), re-optimizes, and the
          // page ends up with two React copies.
          optimizeDeps: {
            include: [
              '@hookform/resolvers/zod',
              '@radix-ui/react-alert-dialog',
              '@radix-ui/react-dialog',
              '@radix-ui/react-toast',
              '@tanstack/react-query',
              'downshift',
              'msw/browser',
              'react-dom/client',
              'react-hook-form',
              'react-router-dom',
              'react/jsx-dev-runtime',
              'styled-components',
              'zod',
            ],
          },
          server: { fs: { allow: servedRoots } },
          test: {
            name: 'storybook',
            // One file at a time in each browser. By default both get a
            // session per core, and all of them wait for the same dev server:
            // on 8 cores that took 72 s instead of 46 s, stories ran into
            // their time limit, and now and then WebKit never opened a page.
            maxWorkers: 1,
            browser: {
              enabled: true,
              headless: true,
              provider: playwright({}),
              // WebKit too: focus handling (dialogs, buttons) differs most
              // in Safari.
              instances: [{ browser: 'chromium' }, { browser: 'webkit' }],
            },
          },
        },
      ],
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: [
          'src/**/*.test.{ts,tsx}',
          'src/**/__tests__/**',
          'src/**/*.stories.tsx',
          'src/test/**',
          'src/**/*.d.ts',
        ],
        reporter: ['text-summary', 'html', 'lcov'],
        // Floors set just below the measured coverage. Raise them when
        // coverage improves; never lower them to make a change pass
        // (docs/guardrails.md#evolving-limits-deliberately). Core infrastructure has its
        // own, stricter floors on top of the global (all files) floor.
        thresholds: {
          statements: 77,
          branches: 63,
          functions: 84,
          lines: 79,
          'src/api/**': {
            statements: 96,
            branches: 90,
            functions: 92,
            lines: 97,
          },
          // starter:session-start
          'src/auth/**': {
            statements: 94,
            branches: 67,
            functions: 98,
            lines: 95,
          },
          // starter:session-end
          'src/config/**': {
            statements: 96,
            branches: 94,
            functions: 98,
            lines: 98,
          },
          'src/forms/**': {
            statements: 98,
            branches: 88,
            functions: 98,
            lines: 98,
          },
          'src/{containers/routing,guards,globals/navigation}/**': {
            statements: 98,
            branches: 90,
            functions: 98,
            lines: 98,
          },
          // starter:reference-start
          'src/features/resources/**': {
            statements: 92,
            branches: 83,
            functions: 95,
            lines: 94,
          },
          // starter:reference-end
        },
      },
    },
  }),
);
