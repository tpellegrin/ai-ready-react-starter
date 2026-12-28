/** Longer than this is no connection, whatever the phone says. */
const TIMEOUT_MS = 10_000;

const ask = (url: string, cache: RequestCache) =>
  fetch(url, {
    cache,
    // An answer from elsewhere is one, too: a sign-in in front of the app.
    redirect: 'manual',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

/**
 * Before the app is loaded anew because one of its files could not be: does
 * the server answer? Asks for the page, which the reload needs, and not for
 * the browser's copy of it. Any answer counts.
 *
 * Also asks for the files again. Safari remembers a preloaded script that
 * failed, and answers from that memory even after a reload.
 */
export const refetchAppFiles = async (): Promise<boolean> => {
  const files = document.querySelectorAll<HTMLLinkElement>(
    'link[rel="modulepreload"]',
  );
  const [page] = await Promise.allSettled([
    ask(window.location.href, 'no-store'),
    ...Array.from(files, ({ href }) => ask(href, 'default')),
  ]);
  return page.status === 'fulfilled';
};
