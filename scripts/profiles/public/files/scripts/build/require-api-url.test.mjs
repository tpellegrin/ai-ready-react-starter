// @ts-check
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { requireApiUrl } from './require-api-url.mjs';

describe('requireApiUrl', () => {
  let root = '';
  beforeAll(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'require-api-url-'));
    fs.mkdirSync(path.join(root, 'src/api'), { recursive: true });
    fs.writeFileSync(
      path.join(root, 'src/api/client.ts'),
      'export const apiClient = {};\n',
    );
    fs.writeFileSync(path.join(root, 'src/static.ts'), 'export default 1;\n');
    fs.writeFileSync(
      path.join(root, 'src/data.ts'),
      "export const load = () => import('./api/client');\n",
    );
  });
  afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

  const buildFrom = (/** @type {string} */ entry) =>
    build({
      root,
      configFile: false,
      logLevel: 'silent',
      plugins: [requireApiUrl()],
      build: {
        write: false,
        lib: { entry: path.join(root, entry), formats: ['es'] },
      },
    });

  it('accepts a site that never calls an API', async () => {
    await expect(buildFrom('src/static.ts')).resolves.toBeDefined();
  });

  it('refuses the API client without an address, also in a lazy page', async () => {
    await expect(buildFrom('src/data.ts')).rejects.toThrow(
      /VITE_API_BASE_URL is not set, but a page uses the API client/,
    );
  });
});
