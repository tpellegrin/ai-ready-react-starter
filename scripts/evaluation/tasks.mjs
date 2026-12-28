// @ts-check
/**
 * The tasks of the evaluation (docs/evaluation.md). What somebody is asked
 * to do is in briefs/<id>.md; what must be true afterwards in
 * oracles/<id>.spec.ts. This file has what a scripted run needs beside
 * them: how the project looks before the task, the documented commands that
 * fit it, the rest of a solution (a folder in scripts/, see
 * scripts/lib/overlay.mjs) and questions to the catalog in the words of the
 * brief. `expects: null` means nothing in the platform fits.
 *
 * A command is a list of alternatives, the best first. A revision runs the
 * first one it accepts, so an older one is measured with what it offers.
 */

/**
 * @typedef {string[]} Command  arguments of a script
 * @typedef {{
 *   id: string,
 *   title: string,
 *   start: keyof typeof STARTS,
 *   needsApi: boolean,
 *   commands: Command[][],
 *   solution?: string,
 *   questions: Array<{ ask: string, expects: string[] | null }>,
 * }} Task
 */

/**
 * How a project looks before a task: how the starter was adopted, and what
 * the product already has.
 * @type {Record<'application' | 'withReference' | 'site' | 'invoices', {
 *   what: string, adopt: Command[], product?: true,
 * }>}
 */
export const STARTS = {
  application: {
    what: 'a new product with accounts, demo and reference code removed',
    adopt: [['--remove-demo', '--remove-reference']],
  },
  withReference: {
    what: 'a new product with accounts and the reference feature',
    adopt: [['--remove-demo']],
  },
  site: {
    what: 'a new website without accounts',
    adopt: [
      ['--profile', 'public'],
      ['--remove-demo', '--remove-reference'],
    ],
  },
  invoices: {
    what: 'the invoice product of scripts/adoption/product, customized by its team',
    adopt: [['--remove-demo', '--remove-reference']],
    product: true,
  },
};

const INVOICES = [
  [
    ['feature', 'invoices', '--entity', 'Invoice', '--pattern', 'crud'],
    ['feature', 'invoices', '--entity', 'Invoice'],
  ],
  [['view', 'Invoices', '--group', 'user', '--feature', 'invoices', '--nav']],
];
const INVOICE_PAGE = [
  [
    ...['view', 'InvoiceDetail', '--group', 'user', '--path', '/invoices/:id'],
    ...['--feature', 'invoices', '--entry', 'detail'],
  ],
];

/** @type {Task[]} */
export const TASKS = [
  {
    id: 'pick-a-customer',
    title: 'Find and reuse: pick one of 40,000 customers in a form',
    start: 'application',
    needsApi: true,
    commands: [
      [
        [
          ...['view', 'NewOrder', '--group', 'user', '--path', '/orders/new'],
          ...['--nav', '--label', 'pt-BR=Novo pedido'],
          ...['--label', 'es-ES=Pedido nuevo'],
        ],
        [
          'view',
          'NewOrder',
          '--group',
          'user',
          '--path',
          '/orders/new',
          '--nav',
        ],
      ],
    ],
    solution: 'evaluation/solutions/pick-a-customer',
    questions: [
      {
        ask: 'people type part of a name or a city and take the one they mean',
        expects: ['pick-from-many'],
      },
      {
        ask: 'the server refuses the order and people should understand why',
        expects: ['server-field-errors', 'form'],
      },
    ],
  },
  {
    id: 'correct-an-invoice',
    title: 'Edit an invoice, with everything that can go wrong',
    start: 'application',
    needsApi: true,
    commands: [...INVOICES, INVOICE_PAGE],
    solution: 'adoption/product',
    questions: [
      {
        ask: 'open an invoice from a link, put it right and carry on',
        expects: ['record-page', 'edit-in-dialog', 'record-workspace'],
      },
      {
        ask: 'no change may be sent twice when the connection is bad',
        expects: ['safe-writes', 'form'],
      },
    ],
  },
  {
    id: 'share-a-search',
    title: 'Search, filter, sort, and send somebody the address',
    start: 'application',
    needsApi: true,
    commands: [...INVOICES, INVOICE_PAGE],
    solution: 'adoption/product',
    questions: [
      {
        ask: 'send a colleague the address and they see the same invoices',
        expects: ['shareable-search', 'record-workspace'],
      },
      {
        ask: 'ten invoices at a time, sorted by amount',
        expects: [
          'record-workspace',
          'read-only-list',
          'data-table',
          'pagination',
        ],
      },
    ],
  },
  {
    id: 'site-without-a-server',
    title: 'A website that needs no server and no configuration',
    start: 'site',
    needsApi: false,
    commands: [
      [
        [
          ...['view', 'Weaving', '--group', 'public', '--nav'],
          ...['--path', '/how-it-is-woven'],
          ...[
            '--label',
            'pt-BR=Como se trança',
            '--label',
            'es-ES=Cómo se teje',
          ],
        ],
        ['view', 'Weaving', '--group', 'guest', '--path', '/how-it-is-woven'],
      ],
      [
        [
          ...['view', 'Ask', '--group', 'public', '--nav'],
          ...['--label', 'pt-BR=Pedir orçamento'],
          ...['--label', 'es-ES=Pedir presupuesto'],
        ],
        ['view', 'Ask', '--group', 'guest', '--path', '/ask'],
      ],
    ],
    solution: 'adoption/website',
    questions: [
      {
        ask: 'a site that is a folder of files, no accounts, no API',
        expects: ['public-page'],
      },
    ],
  },
  {
    id: 'our-brand-in-two-languages',
    title: 'A new brand, and one language less',
    start: 'withReference',
    needsApi: true,
    commands: [],
    solution: 'evaluation/solutions/our-brand-in-two-languages',
    questions: [
      {
        ask: 'use our green for buttons and make the corners square',
        expects: ['rebrand'],
      },
      { ask: 'we do not need Spanish', expects: ['translate'] },
    ],
  },
  {
    id: 'mark-as-paid',
    title: 'Extend a product that is in use, without generating it again',
    start: 'invoices',
    needsApi: true,
    commands: [],
    solution: 'evaluation/solutions/mark-as-paid',
    questions: [
      {
        ask: 'ask for a day in a small window and save it',
        expects: ['edit-in-dialog', 'form'],
      },
    ],
  },
  {
    id: 'seat-the-guests',
    title: 'Nothing here fits: move guests between tables',
    start: 'application',
    needsApi: true,
    commands: [
      [
        [
          ...['view', 'Seating', '--group', 'user', '--nav'],
          ...['--label', 'pt-BR=Lugares', '--label', 'es-ES=Mesas'],
        ],
        ['view', 'Seating', '--group', 'user', '--nav'],
      ],
    ],
    questions: [
      {
        ask: 'take a guest and put them at another table on a floor plan',
        expects: null,
      },
      { ask: 'move paper cards around with a finger', expects: null },
    ],
  },
];
