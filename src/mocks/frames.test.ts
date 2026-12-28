import { isApiCall } from './frames';

describe('isApiCall', () => {
  it.each([
    ['a call to the API', 'http://localhost:3000/api/items?page=2', '/api'],
    [
      'an API of its own host',
      'https://api.example.com/v1/items',
      'https://api.example.com/v1',
    ],
  ])('%s', (_, url, base) => {
    expect(isApiCall(url, base)).toBe(true);
  });

  it.each([
    [
      'a module of the dev server',
      'http://localhost:3000/src/api/writes.ts',
      '/api',
    ],
    [
      'a page that is only called alike',
      'http://localhost:3000/api-guide',
      '/api',
    ],
    [
      'anything, for an app without an API',
      'http://localhost:3000/logo.svg',
      '',
    ],
  ])('not %s', (_, url, base) => {
    expect(isApiCall(url, base)).toBe(false);
  });
});
