import { type Theme } from './types';

declare module 'styled-components' {
  // noinspection JSUnusedGlobalSymbols
  export interface DefaultTheme extends Theme {}
}

export type { Theme, TypeRole } from './types';
export type { ThemeChanges } from './extendTheme';
