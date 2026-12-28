import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { CAPABILITIES } from '../catalog/capabilities.mjs';

import { findCapabilities } from './capabilities.mjs';
import { nameOf, namedBlocks } from './capability-names.mjs';
import { listBlocks } from './catalog.mjs';

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

const NAMES = CAPABILITIES.flatMap(({ id, names = [] }) =>
  names.map((name) => ({ id, name })),
);
/** The entries with this name. @param {string} name */
const ownersOf = (name) =>
  NAMES.filter((other) => nameOf(other.name) === nameOf(name)).map(
    ({ id }) => id,
  );
/** How people ask for a thing whose name they know. @param {string} name */
const requestsFor = (name) => [
  `a ${name}`,
  `Add a ${name}`,
  `How do I build our own ${name} component?`,
];

describe('the names of the catalog', () => {
  it('are there for every task, and each only once', () => {
    for (const { id, names = [] } of CAPABILITIES) {
      expect(names.length, id).toBeGreaterThan(2);
      expect(new Set(names.map(nameOf)).size, id).toBe(names.length);
    }
  });

  it('lead to their entry, whatever people put around them', () => {
    const wrong = NAMES.flatMap(({ name }) => {
      const owners = ownersOf(name);
      return requestsFor(name).filter((task) => {
        const first = findCapabilities(task).slice(0, owners.length);
        return !first.every(
          ({ capability, isSure }) =>
            owners.includes(capability.id) && isSure === (owners.length === 1),
        );
      });
    });
    expect(wrong).toEqual([]);
  });

  it.each([
    ['date-picker', 'DatePicker'],
    ['date pickers', 'a date selector'],
    ['image uploader', 'image upload'],
    ['modal form', 'popup form'],
    ['search input', 'a search field'],
    ['login screen', 'a new login page'],
  ])('may be written "%s" or "%s"', (name, other) => {
    expect(nameOf(name)).toBe(nameOf(other).replace(/^a/, ''));
  });
});

describe('a question that contains a name', () => {
  /** @param {string} task */
  const answerTo = (task) =>
    findCapabilities(task).map(({ capability, isSure }) =>
      isSure ? `${capability.id}!` : capability.id,
    );

  it.each([
    ['a navbar with our logo', 'site-navigation!'],
    ['add a date picker to the booking form', 'date-field!'],
    ['a call to action at the end of the page', 'link-button!'],
    ['a toast when the order was sent', 'feedback!'],
    // Only the end of it, or only the beginning, is a name.
    ['a skeleton loader', 'loading-and-errors!'],
    ['an image uploader', 'upload-file!'],
    ['a chart page', 'charts!'],
    // Nobody here knows what "virtualized" means.
    ['a virtualized table', 'data-table'],
    // What follows says more than the name does.
    ['a page for one customer', 'record-page!'],
    ['a dropdown to choose a customer', 'pick-from-many!'],
  ])('"%s" → %s', (task, first) => {
    expect(answerTo(task)[0]).toBe(first);
  });

  it('recommends none of two entries that both fit', () => {
    expect(answerTo('a banner').slice(0, 2).sort()).toEqual([
      'feedback',
      'page-section',
    ]);
    // A form by name, an upload by what it is for.
    expect(answerTo('a form to upload a file').slice(0, 2)).toEqual([
      'upload-file',
      'form',
    ]);
  });
});

describe('namedBlocks', () => {
  const blocks = ['RadioGroup', 'Checkbox', 'Button', 'Icon', 'LinkBase']
    .map((name) => ({ name, kind: 'component' }))
    .concat({ name: 'buttons', kind: 'feature' });
  /** @param {string} task */
  const found = (task) =>
    namedBlocks(task, blocks).blocks.map(({ name }) => name);

  it.each([
    ['a radio group', ['RadioGroup']],
    ['Checkboxes', ['Checkbox']],
    ['add a link', ['LinkBase']],
    ['an icon button', ['Button', 'Icon']],
    ['a radio button', ['RadioGroup', 'Button']],
    ['a tree', []],
    ['the text on the button', []],
    ['a button that opens a page', []],
  ])('finds what "%s" is made of', (task, names) => {
    expect(found(task)).toEqual(names);
  });

  it('knows whether a block has this very name', () => {
    expect(namedBlocks('a check box', blocks).isExact).toBe(true);
    expect(namedBlocks('an icon button', blocks).isExact).toBe(false);
  });
});

/**
 * What the usual component libraries call their components (MUI, Ant Design,
 * shadcn/ui, Bootstrap, GOV.UK, Carbon, Polaris, PrimeReact): the words
 * people bring along. `=Name` is a building block instead of a task.
 */
const LIBRARY_NAMES = {
  'pick-from-many': 'Autocomplete, Combobox, Async Select',
  '=Button': 'Button, Icon Button, Submit Button',
  '=Checkbox': 'Checkbox, Checkboxes, Checkbox Group',
  '=RadioGroup': 'Radio Group, Radios, Radio Button',
  '=Select': 'Select, Select Field',
  '=Textarea': 'Textarea, Text Area',
  '=DescriptionList': 'Description List, Descriptions',
  '=SkipLink': 'Skip Link',
  form: 'Form, Text Field, Form Validation',
  'status-label': 'Badge, Chip, Tag, Pill, Lozenge',
  'data-table': 'Table, Data Table, Data Grid, Index Table',
  feedback: 'Alert, Snackbar, Toast, Flash Message, Message Bar',
  'confirm-delete': 'Alert Dialog, Popconfirm, Confirm Popup, Delete Modal',
  'edit-in-dialog': 'Dialog, Modal, Modal Dialog',
  'loading-and-errors':
    'Spinner, Loader, Skeleton, Empty State, Progress Spinner, Loading Overlay',
  'show-hide': 'Accordion, Collapse, Collapsible, Disclosure',
  'site-navigation': 'App Bar, Navbar, Navigation Menu, Navigation Bar',
  menu: 'Dropdown Menu, Context Menu, Tooltip',
  'multi-step': 'Stepper, Steps, Wizard',
  tabs: 'Tabs, Segmented Control, Tab View',
  'page-layout': 'Card, Container, Grid, Layout, Tile, Inline Grid',
  'page-heading': 'Back Link, Page Header',
  'page-section': 'Hero',
  pagination: 'Pagination, Paginator, Pager',
  motion: 'Transition, Transitions',
  'date-field': 'Date Picker, Date Input, Time Picker',
  'date-range': 'Date Range Picker',
  'upload-file': 'File Upload, Upload, File Uploader, Drop Zone, Dropzone',
  charts: 'Chart, Charts',
  'search-box': 'Search Bar, Search Input, Search Box, Search',
  'shareable-search': 'Filters',
  'drag-and-drop': 'Kanban Board',
  'rich-text': 'Rich Text Editor, Markdown',
  translate: 'Language Switcher, Locale Switcher',
  rebrand: 'Dark Mode, Theme Switcher, CSS Variables',
};

describe('somebody who knows a component library', () => {
  const blocks = listBlocks(root);
  /** A product may have removed a block it does not use. */
  const here = Object.entries(LIBRARY_NAMES).filter(
    ([expected]) =>
      !expected.startsWith('=') ||
      blocks.some(({ name }) => `=${name}` === expected),
  );

  it.each(here)('finds %s', (expected, names) => {
    const wrong = names.split(', ').filter((name) => {
      const [best] = findCapabilities(`add a ${name}`);
      const parts = namedBlocks(`add a ${name}`, blocks);
      return expected.startsWith('=')
        ? !parts.blocks.some((block) => `=${block.name}` === expected) ||
            (best?.isSure && (best.score === 1 || !parts.isExact))
        : best?.capability.id !== expected;
    });
    expect(wrong).toEqual([]);
  });
});
