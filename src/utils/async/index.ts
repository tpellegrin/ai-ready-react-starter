/**
 * Reports an error nobody expected: a page that crashed or could not be
 * loaded, background work that failed, an app that did not start. Everything
 * of that kind ends here, so this is the place for an error-reporting
 * service. What people can do something about (wrong input, no connection) is
 * shown to them instead.
 */
export const reportUnexpectedError = (error: unknown): void => {
  console.error('[unexpected]', error);
};

/**
 * Start async work from a synchronous callback (event handler, effect,
 * timer) without leaving a floating promise. Rejections go to `onError`
 * (default: reportUnexpectedError) instead of becoming unhandled.
 *
 * Prefer awaiting inside an async function or letting TanStack Query own the
 * promise. Never use `void promise`, which hides rejections.
 */
export const runDetached = (
  task: PromiseLike<unknown>,
  onError: (error: unknown) => void = reportUnexpectedError,
): void => {
  Promise.resolve(task).catch(onError);
};
