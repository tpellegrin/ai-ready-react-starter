import { NavLink } from 'react-router-dom';
import { css, styled } from 'styled-components';

import { ButtonBase } from 'components/ButtonBase';
import { Container } from 'components/Container';
import { down } from 'styles/media';
import { focusRing } from 'styles/mixins';
import { typography } from 'styles/themes/typography';

const ROW_HEIGHT = '3.5rem';

/**
 * Where the navigation waits behind a button. The row is the base style, so
 * unit tests (no media queries there) find the links without opening a menu.
 */
const narrow = down('tablet');

export const _SiteHeaderRoot = styled.header`
  position: relative;
  width: 100%;
  padding-top: env(safe-area-inset-top);
  border-bottom: 0.0625rem solid ${({ theme }) => theme.colors.border.default};
  background-color: ${({ theme }) => theme.colors.surface.base};
`;

/** Lines up with the pages below it. */
export const _SiteHeaderBar = styled(Container)`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: ${({ theme }) => theme.spacers.xl};
  min-height: ${ROW_HEIGHT};
`;

export const _SiteHeaderBrand = styled.div`
  ${typography.bodyMdBold}

  flex: 0 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;

  ${narrow} {
    flex: 1 1 auto;
  }
`;

export const _SiteHeaderToggle = styled(ButtonBase)`
  ${typography.bodyMdBold}

  display: none;

  ${narrow} {
    display: inline-flex;
    gap: ${({ theme }) => theme.spacers.xs};
    align-items: center;
    min-height: 2.75rem;
    padding-inline: ${({ theme }) => theme.spacers.xs};
    margin-inline-end: calc(-1 * ${({ theme }) => theme.spacers.xs});
    border-radius: ${({ theme }) => theme.borderRadii.xs};
  }
`;

export const _SiteHeaderPanel = styled.div<{ $isOpen: boolean }>`
  display: flex;
  flex: 1 1 0;
  flex-flow: row wrap;
  gap: ${({ theme }) => theme.spacers.xs} ${({ theme }) => theme.spacers.md};
  align-items: center;
  justify-content: space-between;
  padding-block: ${({ theme }) => theme.spacers.xs};

  ${narrow} {
    display: ${({ $isOpen }) => ($isOpen ? 'flex' : 'none')};
    flex: 1 1 100%;
    flex-flow: column nowrap;
    gap: ${({ theme }) => theme.spacers.md};
    align-items: stretch;
    max-height: calc(100dvh - ${ROW_HEIGHT});
    padding-bottom: ${({ theme }) => theme.spacers.md};
    overflow-y: auto;
  }
`;

export const _SiteHeaderList = styled.ul`
  display: flex;
  flex-flow: row wrap;
  gap: ${({ theme }) => theme.spacers.xxs};
  margin: 0;
  padding: 0;
  list-style: none;

  ${narrow} {
    flex-flow: column nowrap;
    gap: 0;
  }
`;

const currentLink = css`
  color: ${({ theme }) => theme.colors.text.primary};
  text-decoration: underline;
  text-decoration-thickness: 0.125rem;
  text-underline-offset: 0.5em;
`;

export const _SiteHeaderLink = styled(NavLink)`
  ${typography.bodyMd}

  display: flex;
  align-items: center;
  min-height: 2.25rem;
  padding-inline: ${({ theme }) => theme.spacers.xs};
  border-radius: ${({ theme }) => theme.borderRadii.xs};
  color: ${({ theme }) => theme.colors.text.secondary};
  text-decoration: none;

  &:hover {
    color: ${({ theme }) => theme.colors.text.primary};
  }

  &[aria-current] {
    ${currentLink}
  }

  &:focus-visible {
    ${focusRing}
  }

  ${narrow} {
    min-height: 2.75rem;
    padding-inline: 0;
  }
`;

export const _SiteHeaderTools = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacers.sm};
`;
