#!/usr/bin/env node
// @ts-check
/* global document -- the measuring function runs in the browser */
/**
 * Measures the stand-in people read until a web font has arrived, so that
 * nothing moves when it does (src/styles/fonts.ts).
 *
 *   pnpm font:fallback <file.woff2> [--system Arial] [--weight 400] [--weight 700]
 *
 * Prints one @font-face rule per weight: the system font, scaled to take the
 * same space as the web font. Widths are measured over the product's own
 * English texts, in Chromium. Use a system font of the same kind (Arial for a
 * sans serif, Georgia for a serif) and a machine that has it. Writes nothing.
 */
import fs from 'node:fs';
import path from 'node:path';

import { chromium } from '@playwright/test';

import { parseJson } from './lib/files.mjs';
import { flattenMessages } from './lib/i18n.mjs';
import { readOptions } from './lib/options.mjs';

const { values, positionals } = readOptions('font:fallback', {
  allowPositionals: true,
  options: {
    system: { type: 'string', default: 'Arial' },
    weight: { type: 'string', multiple: true, default: ['400', '700'] },
  },
});
const [file] = positionals;
/** @param {string} message @returns {never} */
const stop = (message) => {
  console.error(`[font:fallback] ${message}`);
  process.exit(2);
};
if (!file || !/\.woff2$/.test(file) || !fs.existsSync(file)) {
  stop(
    'Name a .woff2 file, e.g. pnpm font:fallback src/assets/fonts/Inter/inter-latin.woff2',
  );
}
const weights = values.weight.map(Number);
if (weights.some((weight) => !(weight >= 1 && weight <= 1000))) {
  stop('--weight is a number from 1 to 1000.');
}

/** PostScript names, which some browsers want: [regular, bold]. */
const POSTSCRIPT = new Map([
  ['Arial', ['ArialMT', 'Arial-BoldMT']],
  ['Georgia', ['Georgia', 'Georgia-Bold']],
  ['Times New Roman', ['TimesNewRomanPSMT', 'TimesNewRomanPS-BoldMT']],
]);

const texts = [
  ...flattenMessages(
    parseJson(fs.readFileSync('src/i18n/locales/en-US.json', 'utf8')),
  ).values(),
].join(' ');
if (!texts) stop('src/i18n/locales/en-US.json has no texts to measure with.');

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent('<!doctype html>');
  const measured = await page.evaluate(
    async ({ source, system, postscript, weights, texts }) => {
      const fonts = /** @type {{ add: (font: FontFace) => void }} */ (
        /** @type {unknown} */ (document.fonts)
      );
      const context = document.createElement('canvas').getContext('2d');
      if (!context) throw new Error('no canvas');
      /** @param {string} family @param {number} weight */
      const measure = (family, weight) => {
        context.font = `${weight} 1000px "${family}"`;
        return context.measureText(texts);
      };
      const rules = [];
      for (const weight of weights) {
        const web = new FontFace(`web${weight}`, `url(${source})`, {
          weight: '1 1000',
        });
        fonts.add(await web.load());
        // Browsers find a bold face by its full name, not by its weight.
        const isBold = weight >= 600;
        const names = [
          ...new Set([
            isBold ? `${system} Bold` : system,
            ...(postscript ? [postscript[isBold ? 1 : 0] ?? system] : []),
          ]),
        ];
        const local = new FontFace(
          `system${weight}`,
          names.map((name) => `local("${name}")`).join(', '),
        );
        try {
          fonts.add(await local.load());
        } catch {
          return { missing: names[0] };
        }
        const real = measure(`web${weight}`, weight);
        const standIn = measure(`system${weight}`, 400);
        rules.push({
          weight,
          names,
          size: real.width / standIn.width,
          ascent: real.fontBoundingBoxAscent / 1000,
          descent: real.fontBoundingBoxDescent / 1000,
        });
      }
      return { rules };
    },
    {
      source: `data:font/woff2;base64,${fs.readFileSync(file).toString('base64')}`,
      system: values.system,
      postscript: POSTSCRIPT.get(values.system) ?? null,
      weights,
      texts,
    },
  );
  if (!measured.rules) {
    stop(
      `This machine has no "${measured.missing}". Measure on one that does, or choose another --system font.`,
    );
  }
  const family = path
    .basename(path.dirname(file))
    .replace(/[^\p{L}\p{N} -]/gu, '');
  const percent = (/** @type {number} */ value) =>
    `${Math.round(value * 1000) / 10}%`;
  for (const { weight, names, size, ascent, descent } of measured.rules) {
    console.log(`@font-face {
  font-weight: ${weight};
  font-family: '${family} Fallback';
  src: ${names.map((name) => `local('${name}')`).join(', ')};
  ascent-override: ${percent(ascent / size)};
  descent-override: ${percent(descent / size)};
  line-gap-override: 0%;
  size-adjust: ${percent(size)};
}
`);
  }
} finally {
  await browser.close();
}
