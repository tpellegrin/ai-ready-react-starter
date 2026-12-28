import { createGlobalStyle } from 'styled-components';

import cyrillicExt from 'assets/fonts/Inter/inter-cyrillic-ext.woff2';
import cyrillic from 'assets/fonts/Inter/inter-cyrillic.woff2';
import greekExt from 'assets/fonts/Inter/inter-greek-ext.woff2';
import greek from 'assets/fonts/Inter/inter-greek.woff2';
import latinExt from 'assets/fonts/Inter/inter-latin-ext.woff2';
import latin from 'assets/fonts/Inter/inter-latin.woff2';
import vietnamese from 'assets/fonts/Inter/inter-vietnamese.woff2';

/**
 * Inter 4 as one variable font (every weight), cut by script: the browser
 * downloads a file when a character of its range appears, so most visits
 * need `latin` only (index.html preloads it). Where ranges overlap the last
 * rule wins: keep `latin` last. The ranges are the font publisher's.
 *
 * Until Inter arrives people read `Inter Fallback`: Arial, stretched to take
 * the same space (widths measured over this app's texts), so nothing moves
 * when the fonts swap. A product with another font measures its own.
 */
export const FontStyles = createGlobalStyle`
  @font-face {
    font-weight: 100 900;
    font-family: Inter;
    font-style: normal;
    src: url(${vietnamese}) format('woff2');
    font-display: swap;
    unicode-range: U+102-103, U+110-111, U+128-129, U+168-169, U+1A0-1A1, U+1AF-1B0, U+300-301, U+303-304, U+306, U+308-309, U+31B, U+323, U+1EA0-1EF9, U+20AB;
  }

  @font-face {
    font-weight: 100 900;
    font-family: Inter;
    font-style: normal;
    src: url(${cyrillicExt}) format('woff2');
    font-display: swap;
    unicode-range: U+460-479, U+480-48F, U+492-49D, U+4A0-4AF, U+4B2-4FF, U+52F, U+20B4, U+2DFF, U+A69F;
  }

  @font-face {
    font-weight: 100 900;
    font-family: Inter;
    font-style: normal;
    src: url(${cyrillic}) format('woff2');
    font-display: swap;
    unicode-range: U+301, U+400-45F, U+490-491, U+4B0-4B1, U+2116;
  }

  @font-face {
    font-weight: 100 900;
    font-family: Inter;
    font-style: normal;
    src: url(${greekExt}) format('woff2');
    font-display: swap;
    unicode-range: U+1F00-1F15, U+1F18-1F1D, U+1F20-1F45, U+1F48-1F4D, U+1F50-1F57, U+1F59, U+1F5B, U+1F5D, U+1F5F-1F7D, U+1F80-1FB4, U+1FB6-1FC4, U+1FC6-1FD3, U+1FD6-1FDB, U+1FDD-1FEF, U+1FF2-1FF4, U+1FF6-1FFE;
  }

  @font-face {
    font-weight: 100 900;
    font-family: Inter;
    font-style: normal;
    src: url(${greek}) format('woff2');
    font-display: swap;
    unicode-range: U+374-376, U+37A-37F, U+384-38A, U+38C, U+38E-3A1, U+3A3-3D7, U+3DC-3DD, U+3F0-3F6, U+3F9-3FA, U+3FC-3FF;
  }

  @font-face {
    font-weight: 100 900;
    font-family: Inter;
    font-style: normal;
    src: url(${latinExt}) format('woff2');
    font-display: swap;
    unicode-range: U+100-130, U+132-148, U+14A-151, U+154-1C3, U+1C5-254, U+256-27B, U+27E-284, U+286-290, U+292-2A4, U+2A6-2BA, U+2BC-2C5, U+2C7-2CC, U+2CE-2D7, U+2DD-2FF, U+1E00-1E9B, U+1E9D-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20AF, U+20B1-20B5, U+20B8-20BA, U+20BC-20BF, U+2113, U+2C7C, U+2C7F, U+A7FF;
  }

  @font-face {
    font-weight: 100 900;
    font-family: Inter;
    font-style: normal;
    src: url(${latin}) format('woff2');
    font-display: swap;
    unicode-range: U+0, U+20-7E, U+A0-AC, U+AE-FF, U+131, U+152-153, U+2BB-2BC, U+2C6, U+2DA, U+2DC, U+300-304, U+308-30A, U+323, U+327, U+2002, U+2009, U+200B, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2191, U+2193, U+2212, U+FEFF;
  }

  @font-face {
    font-weight: 100 599;
    font-family: 'Inter Fallback';
    src: local('Arial'), local('ArialMT');
    ascent-override: 91%;
    descent-override: 22.6%;
    line-gap-override: 0%;
    size-adjust: 106.5%;
  }

  @font-face {
    font-weight: 600 900;
    font-family: 'Inter Fallback';
    src: local('Arial Bold'), local('Arial-BoldMT');
    ascent-override: 95.8%;
    descent-override: 23.8%;
    line-gap-override: 0%;
    size-adjust: 101.1%;
  }
`;
