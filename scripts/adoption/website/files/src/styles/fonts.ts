import { createGlobalStyle } from 'styled-components';

import latinExt from 'assets/fonts/Besley/besley-latin-ext.woff2';
import latin from 'assets/fonts/Besley/besley-latin.woff2';

/**
 * Besley, one variable font for every weight, cut by script: English,
 * Portuguese and Spanish need `latin` only (index.html preloads it). The
 * ranges are the publisher's; where they overlap the last rule wins.
 *
 * Until it arrives people read `Besley Fallback`: Georgia in the same space,
 * measured with `pnpm font:fallback`.
 */
export const FontStyles = createGlobalStyle`
  @font-face {
    font-weight: 400 900;
    font-family: Besley;
    font-style: normal;
    src: url(${latinExt}) format('woff2');
    font-display: swap;
    unicode-range: U+0, U+D, U+20, U+A0, U+100-130, U+132-151, U+154-17F, U+212-213, U+218-21B, U+237, U+2DD, U+300-301, U+303-304, U+308, U+323, U+1E80-1E89, U+1E9E, U+1EF2-1EF3, U+2020;
  }

  @font-face {
    font-weight: 400 900;
    font-family: Besley;
    font-style: normal;
    src: url(${latin}) format('woff2');
    font-display: swap;
    unicode-range: U+0, U+D, U+20-7E, U+A0-FF, U+131, U+152-153, U+2C6, U+2DA, U+2DC, U+300-301, U+303-304, U+308, U+323, U+2002, U+2009, U+200B, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2039-203A, U+2044, U+20AC, U+2212, U+2215;
  }

  @font-face {
    font-weight: 400 699;
    font-family: 'Besley Fallback';
    src: local('Georgia');
    ascent-override: 111.4%;
    descent-override: 37.9%;
    line-gap-override: 0%;
    size-adjust: 112.2%;
  }

  @font-face {
    font-weight: 700 799;
    font-family: 'Besley Fallback';
    src: local('Georgia Bold'), local('Georgia-Bold');
    ascent-override: 119.3%;
    descent-override: 40.5%;
    line-gap-override: 0%;
    size-adjust: 104.8%;
  }

  @font-face {
    font-weight: 800 900;
    font-family: 'Besley Fallback';
    src: local('Georgia Bold'), local('Georgia-Bold');
    ascent-override: 115%;
    descent-override: 39.1%;
    line-gap-override: 0%;
    size-adjust: 108.7%;
  }
`;
