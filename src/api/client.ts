import { appConfig } from 'config';

// starter:session-start
import { createCsrfToken } from './csrf';
// starter:session-end
import { createHttpClient } from './http';

/**
 * Requests that get no response within this time fail with
 * ApiError('timeout'), so a hung server never leaves the UI loading forever.
 * Pass `timeoutMs` per request for slower endpoints.
 */
export const API_TIMEOUT_MS = 15_000;

// starter:session-start
/** The session's CSRF token (set by the session auth adapter). */
export const csrfToken = createCsrfToken();

// starter:session-end
/** The application's HTTP client for its own API (VITE_API_BASE_URL). */
export const apiClient = createHttpClient({
  baseUrl: appConfig.apiBaseUrl,
  timeoutMs: API_TIMEOUT_MS,
  // starter:session-start
  // Cookie sessions work across origins, too, if the server allows
  // credentialed CORS; the CSRF token goes out on unsafe methods
  // (docs/session-lifecycle.md).
  credentials: 'include',
  headers: csrfToken.headers,
  // starter:session-end
});
