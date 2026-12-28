import { defineConfig, devices, type Project } from '@playwright/test';

/**
 * End-to-end tests (`pnpm test:e2e`). Servers build and serve the app;
 * projects run spec folders against a server in a browser.
 *
 * - production: a real build without mocks; specs fake the API with
 *   page.route. Runs in desktop Chromium and, because the custom
 *   scrolling, transitions, focus handling and native inputs are riskiest
 *   there, in mobile WebKit (iPhone viewport).
 * - production-subpath: the same build deployed below the domain's root
 *   (BASE_PATH): deep links, lazy pages and the API below it.
 * - dev: the Vite dev server, i.e. React's development build with Strict
 *   Mode's effect replay (main.tsx), which built apps never exercise.
 * - demo / demo-subpath: the starter's labelled demo build (MSW in the
 *   browser), at the root and under a GitHub Pages-style sub-path.
 *
 * Servers use ports from 4173 up; when another program holds them, choose
 * another range with E2E_PORT_BASE (docs/configuration.md).
 */
const isCI = !!process.env.CI;
const portBase = Number(process.env.E2E_PORT_BASE ?? 4173);

type Server = {
  port: number;
  base: string;
  command: string;
  env?: Record<string, string>;
};

const build = (name: string, mode: string, port: number) =>
  [
    `vite build --mode ${mode} --outDir dist-e2e/${name} --logLevel warn`,
    `vite preview --outDir dist-e2e/${name} --port ${port} --strictPort`,
  ].join(' && ');

const servers = {
  production: {
    port: portBase + 2,
    base: '/',
    command: build('production', 'production', portBase + 2),
    // starter:session-start
    env: { VITE_API_BASE_URL: '/api' },
    // starter:session-else
    // // Add VITE_API_BASE_URL: '/api' once a page uses the API client.
    // env: {},
    // starter:session-end
  },
  productionSubpath: {
    port: portBase + 5,
    base: '/app/',
    command: build('production-subpath', 'production', portBase + 5),
    env: {
      BASE_PATH: '/app/',
      // starter:session-start
      VITE_API_BASE_URL: '/app/api',
      // starter:session-end
    },
  },
  dev: {
    port: portBase + 3,
    base: '/',
    command: `vite --mode development --port ${portBase + 3} --strictPort`,
  },
  // starter:demo-start
  demo: {
    port: portBase,
    base: '/',
    command: build('demo', 'demo', portBase),
  },
  demoSubpath: {
    port: portBase + 1,
    base: '/starter/',
    command: build('demo-subpath', 'demo', portBase + 1),
    env: { BASE_PATH: '/starter/' },
  },
  // starter:demo-end
} satisfies Record<string, Server>;

const url = (server: Server) => `http://localhost:${server.port}${server.base}`;

const project = (
  name: string,
  server: Server,
  testMatch: string,
  device = devices['Desktop Chrome'],
): Project => ({
  name,
  testMatch,
  use: { ...device, baseURL: url(server) },
});

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: isCI,
  // One retry on CI captures a trace; a test that only passes on retry is
  // still reported as a failure.
  retries: isCI ? 1 : 0,
  failOnFlakyTests: isCI,
  reporter: isCI
    ? [['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    project('production', servers.production, 'production/**/*.spec.ts'),
    project(
      'mobile-webkit',
      servers.production,
      'production/**/*.spec.ts',
      devices['iPhone 14'],
    ),
    project(
      'production-subpath',
      servers.productionSubpath,
      'subpath/**/*.spec.ts',
    ),
    project('dev', servers.dev, 'dev/**/*.spec.ts'),
    // The design capture contract, on static pages (setContent).
    project('design-contract', servers.production, 'design/scroll.spec.ts'),
    // starter:demo-start
    project('demo', servers.demo, 'demo/**/*.spec.ts'),
    project('demo-subpath', servers.demoSubpath, 'demo/smoke.spec.ts'),
    // starter:demo-end
  ],
  webServer: Object.values(servers).map((server: Server) => ({
    command: server.command,
    url: url(server),
    env: server.env ?? {},
    reuseExistingServer: !isCI,
    timeout: 120_000,
  })),
});
