/** @vitest-environment jsdom */
import { http, HttpResponse } from 'msw';

import { server } from 'mocks/node';

import { refetchAppFiles } from '.';

const FILES = [
  'http://localhost/assets/page.js',
  'http://localhost/assets/shared.js',
];

describe('refetchAppFiles', () => {
  const answerWith = (page: () => Response, file = page) => {
    server.use(
      http.get(window.location.origin, page),
      http.get('http://localhost/assets/*', file),
    );
  };

  beforeEach(() => {
    for (const href of FILES) {
      const link = document.createElement('link');
      Object.assign(link, { rel: 'modulepreload', href });
      document.head.append(link);
    }
  });
  afterEach(() => {
    document.head.replaceChildren();
  });

  it('asks the server, not the cache, for the page, and for every file again', async () => {
    answerWith(() => new HttpResponse('<!doctype html>'));
    const asked = vi.spyOn(window, 'fetch');
    await expect(refetchAppFiles()).resolves.toBe(true);
    expect(asked.mock.calls.map(([url, how]) => [url, how?.cache])).toEqual([
      [window.location.href, 'no-store'],
      ...FILES.map((file) => [file, 'default']),
    ]);
  });

  it.each([
    ['is gone', () => new HttpResponse(null, { status: 404 })],
    ['does not arrive', () => HttpResponse.error()],
  ])('knows that a file that %s is no missing connection', async (_, file) => {
    answerWith(() => new HttpResponse('<!doctype html>'), file);
    await expect(refetchAppFiles()).resolves.toBe(true);
  });

  it('takes a sign-in in front of the app for an answer', async () => {
    answerWith(() => HttpResponse.redirect('https://login.example.test/', 302));
    await expect(refetchAppFiles()).resolves.toBe(true);
  });

  it('says when nobody answers, also for a page without such files', async () => {
    document.head.replaceChildren();
    answerWith(() => HttpResponse.error());
    await expect(refetchAppFiles()).resolves.toBe(false);
  });
});
