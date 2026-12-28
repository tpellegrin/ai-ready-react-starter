import path from 'node:path';

import { defineConfig, devices } from '@playwright/test';

/**
 * Runs the expectations of one brief against a folder somebody finished
 * (`pnpm eval`, scripts/evaluation/run.mjs). They live here, in the
 * starter, and only see the built application the folder serves:
 *
 * - EVAL_DIR: the folder, with its build in `dist`.
 * - EVAL_PORT: a free port.
 * - EVAL_FIELDS=generated: the backend answers with the fields generated
 *   code has before anybody changed it (invoices.ts).
 */
const dir = process.env.EVAL_DIR;
if (!dir) throw new Error('Set EVAL_DIR, or use `pnpm eval`.');
const port = Number(process.env.EVAL_PORT ?? 5290);
const url = `http://localhost:${port}/`;

export default defineConfig({
  testDir: '.',
  outputDir: path.join(dir, 'reports/evaluation'),
  fullyParallel: true,
  timeout: 60_000,
  expect: { timeout: 8000 },
  use: { baseURL: url, screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['iPhone 14'] } },
  ],
  webServer: {
    command: `pnpm exec vite preview --outDir dist --port ${port} --strictPort`,
    cwd: dir,
    url,
  },
});
