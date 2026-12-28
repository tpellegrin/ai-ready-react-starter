import { delay, http, HttpResponse } from 'msw';

import { appConfig } from 'config';
import { consumeFault } from 'mocks/faults';

import { find__Entity__Problem } from '../model';

import { __entity__Db } from './db';

// gen:child-start
const base = `${appConfig.apiBaseUrl}/__parent__/:parentId/__feature_path__`;
// gen:child-end
// gen:alone-start
const base = `${appConfig.apiBaseUrl}/__feature_path__`;
// gen:alone-end

const problem = (status: number, code?: string) =>
  HttpResponse.json(
    {
      title: `Problem ${status}`,
      status,
      ...(code ? { errors: { file: [code] } } : {}),
    },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );

/**
 * Mock endpoints for this feature (dev, demo build, tests, stories). Each
 * can fail once on purpose: injectFault('__feature__.upload').
 */
export const __entity__Handlers = [
  // gen:child-start
  http.get(base, async ({ params }) => {
  // gen:child-end
  // gen:alone-start
  http.get(base, async () => {
  // gen:alone-end
    await delay();
    if (consumeFault('__feature__.list')) return problem(500);
    // gen:child-start
    return HttpResponse.json(__entity__Db.list(String(params.parentId)));
    // gen:child-end
    // gen:alone-start
    return HttpResponse.json(__entity__Db.list());
    // gen:alone-end
  }),

  // gen:child-start
  http.post(base, async ({ request, params }) => {
  // gen:child-end
  // gen:alone-start
  http.post(base, async ({ request }) => {
  // gen:alone-end
    await delay();
    if (consumeFault('__feature__.upload')) return problem(503);
    const file = (await request.formData()).get('file');
    if (!(file instanceof File)) return problem(422, 'required');
    // What the server checks, whatever the browser let through.
    const found = find__Entity__Problem(file);
    if (found) return problem(found === 'size' ? 413 : 422, found);
    return HttpResponse.json(
      // gen:child-start
      __entity__Db.add(String(params.parentId), file),
      // gen:child-end
      // gen:alone-start
      __entity__Db.add(file),
      // gen:alone-end
      { status: 201 },
    );
  }),
];
