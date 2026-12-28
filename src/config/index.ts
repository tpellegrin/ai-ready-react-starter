import type { AppConfig } from './schema';

// starter:session-start
export type { AppConfig, AuthProviderName } from './schema';
// starter:session-else
// export type { AppConfig } from './schema';
// starter:session-end
export { ConfigError } from './errors';
export { DEMO_MODE, IS_DEV, MOCKS_ENABLED } from './buildFlags';

/** Put in by vite.config.ts, like the literals of import.meta.env. */
declare const __APP_CONFIG__: AppConfig;

/**
 * The application's configuration. vite.config.ts validates the VITE_* values
 * (./schema.ts) when a build, the dev server or the tests start and puts the
 * result here, so nobody downloads the rules. Read configuration only through
 * this module; never read import.meta.env elsewhere in src/ (enforced by lint).
 */
export const appConfig: AppConfig = __APP_CONFIG__;

/** Public base path of the deployed app (e.g. "/" or "/my-repo/"). */
export const basePath: string = import.meta.env.BASE_URL;
