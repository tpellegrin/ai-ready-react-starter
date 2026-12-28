import { z } from 'zod';

import { ConfigError } from './errors';

/**
 * Application configuration contract.
 *
 * Pure module: no `import.meta.env`, no DOM. vite.config.ts imports it and
 * validates when a build, the dev server or the tests start; the app gets the
 * result (src/config/index.ts). Application code imports only types from
 * here, or every visitor would download these rules and Zod with them.
 *
 * All values come from VITE_* variables, which Vite inlines into the public
 * bundle at build time. They are not secrets and not runtime-configurable:
 * changing them requires a rebuild. See docs/configuration.md.
 */

// starter:session-start
// starter:demo-start
export const AUTH_PROVIDERS = ['session', 'demo'] as const;
// starter:demo-else
// export const AUTH_PROVIDERS = ['session'] as const;
// starter:demo-end
export type AuthProviderName = (typeof AUTH_PROVIDERS)[number];

// starter:session-end
export type AppConfig = {
  /** Display name (document title, header). */
  appName: string;
  /** API origin or root-relative path, without a trailing slash. */
  // starter:session-start
  // starter:session-else
  // // Empty while nothing uses the API client (vite.config.ts checks that).
  // starter:session-end
  apiBaseUrl: string;
  // starter:session-start
  /** Which AuthAdapter the composition root wires. */
  authProvider: AuthProviderName;
  // starter:session-end
  /** Demo or preview build: mocks are allowed in a production build. */
  demoMode: boolean;
  /** Start the MSW browser worker (reference API) before rendering. */
  mocksEnabled: boolean;
};

export type ConfigContext = {
  /**
   * True for `vite build` output (import.meta.env.PROD at runtime). Real
   * deployments get the strictest rules; the demo mode is an explicit opt-out.
   */
  isProductionBuild: boolean;
};

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

const flag = (name: string) =>
  z
    .enum(['true', 'false'], {
      error: () => `${name} must be "true" or "false"`,
    })
    .default('false')
    .transform((value) => value === 'true');

const parseAbsoluteUrl = (value: string): URL | null => {
  try {
    return new URL(value);
  } catch {
    return null;
  }
};

const apiBaseUrl = z
  .string({ error: 'VITE_API_BASE_URL is required' })
  .trim()
  .refine(
    (value) => {
      if (value.startsWith('/')) return !value.startsWith('//');
      const url = parseAbsoluteUrl(value);
      return url?.protocol === 'http:' || url?.protocol === 'https:';
    },
    {
      error:
        'VITE_API_BASE_URL must be an absolute http(s) URL or a root-relative path such as "/api"',
    },
  )
  .transform((value) => value.replace(/\/+$/, ''));

const envSchema = z.object({
  VITE_APP_NAME: z
    .string()
    .trim()
    .min(1, 'VITE_APP_NAME must not be empty')
    .default('React Starter'),
  // starter:session-start
  VITE_API_BASE_URL: apiBaseUrl,
  VITE_AUTH_PROVIDER: z.enum(AUTH_PROVIDERS, {
    error: () =>
      `VITE_AUTH_PROVIDER must be one of: ${AUTH_PROVIDERS.join(', ')}`,
  }),
  // starter:session-else
  // VITE_API_BASE_URL: apiBaseUrl.default(''),
  // starter:session-end
  VITE_DEMO_MODE: flag('VITE_DEMO_MODE'),
  VITE_ENABLE_MOCKS: flag('VITE_ENABLE_MOCKS'),
});

/** Treat empty strings (e.g. `VITE_API_BASE_URL=`) as "not set". */
const withoutEmptyValues = (env: unknown): Record<string, unknown> => {
  if (!env || typeof env !== 'object') return {};
  return Object.fromEntries(
    Object.entries(env).filter(([, value]) => value !== ''),
  );
};

export type ConfigResult =
  | { ok: true; config: AppConfig }
  | { ok: false; issues: string[] };

export const parseAppConfig = (
  env: unknown,
  context: ConfigContext,
): ConfigResult => {
  const parsed = envSchema.safeParse(withoutEmptyValues(env));
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((issue) => issue.message),
    };
  }

  const raw = parsed.data;
  const config: AppConfig = {
    appName: raw.VITE_APP_NAME,
    apiBaseUrl: raw.VITE_API_BASE_URL,
    // starter:session-start
    authProvider: raw.VITE_AUTH_PROVIDER,
    // starter:session-end
    demoMode: raw.VITE_DEMO_MODE,
    mocksEnabled: raw.VITE_ENABLE_MOCKS,
  };

  const issues: string[] = [];
  // starter:demo-start
  if (config.authProvider === 'demo' && !config.demoMode) {
    issues.push(
      'VITE_AUTH_PROVIDER=demo requires VITE_DEMO_MODE=true (the demo adapter signs in anyone).',
    );
  }
  // starter:demo-end
  if (context.isProductionBuild && !config.demoMode) {
    if (config.mocksEnabled) {
      issues.push(
        'VITE_ENABLE_MOCKS=true is not allowed in a production build unless VITE_DEMO_MODE=true.',
      );
    }
    const url = parseAbsoluteUrl(config.apiBaseUrl);
    if (url?.protocol === 'http:' && !LOCAL_HOSTS.has(url.hostname)) {
      issues.push(
        'VITE_API_BASE_URL must use https:// in a production build (http is allowed only for localhost).',
      );
    }
  }

  return issues.length ? { ok: false, issues } : { ok: true, config };
};

/** Parse or throw a ConfigError with a readable, multi-line message. */
export const loadAppConfig = (
  env: unknown,
  context: ConfigContext,
): AppConfig => {
  const result = parseAppConfig(env, context);
  if (!result.ok) throw new ConfigError(result.issues);
  return result.config;
};
