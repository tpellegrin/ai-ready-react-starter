# API layer

Shared HTTP and server-state plumbing. Feature endpoints live in their
feature (`src/features/<name>/api.ts`), not here.

- `http/` — `createHttpClient` (base URL, JSON, credentials, `AbortSignal`,
  timeouts, per-request headers, empty bodies via `emptyResponse`),
  `ApiError` with kinds `network`, `timeout`, `aborted`, `http`, `parse`,
  `schema`, `isRetryableError`, `isUnauthenticatedError`, `getFieldErrors`
  (422 field codes) and `getErrorMessageKey` (error → i18n key).
- `client.ts` — `apiClient`, configured from `appConfig.apiBaseUrl` (15 s
  timeout).
- `queryClient.ts` — `createQueryClient()` with the app's defaults (bounded
  retries for retryable errors only, no mutation retries).
- `queryView.ts` — `describeQuery`: what a screen shows for a query, also when
  a refresh failed while there is data.
- `writes.ts` — `useConfirmedWrite`: a write is done when the server confirms
  it; the reads that follow may fail on their own.
- `uploads.ts` — `useUpload`: files as multipart, with cancel and retry.

<!-- starter:session-start -->

- `csrf.ts` — the in-memory CSRF token the session adapter sets; `apiClient`
  sends it, and the session's cookie, on unsafe methods.
- `resetSessionCache()` in `queryClient.ts` empties the cache when the signed-in
  user changes.

<!-- starter:session-end -->

Rules:

- Every request names the Zod schema its response must match.
- Pass the query's `signal` so cancellation aborts the request.
- Nothing outside `src/api/http` calls `fetch` (lint-enforced).
- Query keys belong to the feature that owns the data.

See `docs/recipes/data-and-forms.md`, `docs/recipes/uploads.md` and ADR 0011.
