import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';

import { setLocale } from 'i18n';
import { getUnhandledRequest } from 'mocks/frames';
import { resetMockData } from 'mocks/handlers';
import { server } from 'mocks/node';

import { addEveryLocale } from './locales';

// How long `findBy…` and `waitFor` wait before they give up. The default of
// one second is too short for a busy machine; what is there is found at once.
configure({ asyncUtilTimeout: 5000 });

addEveryLocale();

// Requests leave through Node's fetch, which cannot send jsdom's own FormData
// and File: uploads would arrive broken and without a file name. Here as well
// as in vitest-environment.ts, which a file's own `@vitest-environment jsdom`
// comment replaces.
if (typeof document !== 'undefined') {
  const { Blob, File } = await import('node:buffer');
  const { jsdom } = globalThis as unknown as {
    jsdom: { window: { FormData: typeof FormData } };
  };
  const formData = await new Response(new URLSearchParams()).formData();
  const { constructor: NodeFormData } = Object.getPrototypeOf(formData) as {
    constructor: typeof FormData;
  };
  class TestFormData extends NodeFormData {
    constructor(form?: HTMLFormElement, submitter?: HTMLElement | null) {
      super();
      // React reads every submitted form like this; only the DOM's class can.
      if (!form) return;
      new jsdom.window.FormData(form, submitter).forEach((value, name) =>
        this.append(name, value),
      );
    }
  }
  Object.assign(globalThis, { Blob, File, FormData: TestFormData });
}

// jsdom does not implement Pointer Capture; Radix (toast swipe) calls it.
if (
  typeof Element !== 'undefined' &&
  !('hasPointerCapture' in Element.prototype)
) {
  Object.assign(Element.prototype, {
    hasPointerCapture: () => false,
    setPointerCapture: () => undefined,
    releasePointerCapture: () => undefined,
  });
}

/**
 * Every unit test runs against the MSW reference API through the real HTTP
 * client. A request with no matching handler is recorded, answered with a
 * network error, and fails the test that made it.
 */
const unhandledRequests: string[] = [];

beforeAll(() => {
  server.listen({
    onUnhandledFrame({ frame, defaults }) {
      const request = getUnhandledRequest(frame);
      if (!request) return;
      unhandledRequests.push(`${request.method} ${request.url}`);
      defaults.error();
    },
  });
});

afterEach(() => {
  cleanup();
  setLocale('en-US');
  server.resetHandlers();
  resetMockData();
  localStorage.clear();
  sessionStorage.clear();
  vi.clearAllMocks();

  if (unhandledRequests.length) {
    const requests = unhandledRequests.splice(0);
    throw new Error(
      `Unexpected request(s) without an MSW handler:\n  ${requests.join('\n  ')}\nAdd a handler (feature mocks) or server.use(...) in the test.`,
    );
  }
});

afterAll(() => {
  server.close();
});
