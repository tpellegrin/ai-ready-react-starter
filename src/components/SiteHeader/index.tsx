import { useId, useRef, useState, type ReactNode } from 'react';
import { useMatch } from 'react-router-dom';

import { Icon } from 'components/Icon';
import { SkipLink } from 'components/SkipLink';
import { useI18n } from 'i18n/provider';

import {
  _SiteHeaderBar,
  _SiteHeaderBrand,
  _SiteHeaderLink,
  _SiteHeaderList,
  _SiteHeaderPanel,
  _SiteHeaderRoot,
  _SiteHeaderToggle,
  _SiteHeaderTools,
} from './styles';

type LinkProps = {
  to: string;
  /** Not marked on the pages below it, e.g. for the start page "/". */
  end?: boolean | undefined;
  children: ReactNode;
};

/**
 * One entry of the navigation. It stays marked on the pages below it (a
 * record of a list), but only the page itself is announced as current page.
 */
export const SiteHeaderLink = ({ to, end = false, children }: LinkProps) => {
  const isPage = useMatch({ path: to, end: true }) !== null;
  return (
    <li>
      <_SiteHeaderLink
        to={to}
        end={end}
        aria-current={isPage ? 'page' : 'true'}
      >
        {children}
      </_SiteHeaderLink>
    </li>
  );
};

type Props = {
  /** The product's name or logo, usually a link to its start page. */
  brand: ReactNode;
  /** Names the navigation, e.g. "Main". */
  label: string;
  /** SiteHeaderLink elements. */
  links: ReactNode;
  /** Beside the links: language, sign out, a call to action. */
  tools?: ReactNode;
};

/**
 * Header of a page: brand, primary navigation and tools in one row. Where
 * there is no room for a row, a "Menu" button shows them below the brand.
 * Starts with a link to skip it.
 */
export const SiteHeader = ({ brand, label, links, tools }: Props) => {
  const { t } = useI18n();
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  return (
    <_SiteHeaderRoot
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !isOpen) return;
        setIsOpen(false);
        toggleRef.current?.focus();
      }}
    >
      <SkipLink />
      <_SiteHeaderBar>
        <_SiteHeaderBrand>{brand}</_SiteHeaderBrand>
        <_SiteHeaderToggle
          ref={toggleRef}
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => setIsOpen((open) => !open)}
        >
          <Icon name={isOpen ? 'close' : 'menu'} />
          {t('common.navigation.menu')}
        </_SiteHeaderToggle>
        <_SiteHeaderPanel
          id={panelId}
          $isOpen={isOpen}
          onClick={(event) => {
            // The menu has done its job once a page was chosen.
            if (event.target instanceof Element && event.target.closest('a')) {
              setIsOpen(false);
            }
          }}
        >
          <nav aria-label={label}>
            <_SiteHeaderList>{links}</_SiteHeaderList>
          </nav>
          {tools ? <_SiteHeaderTools>{tools}</_SiteHeaderTools> : null}
        </_SiteHeaderPanel>
      </_SiteHeaderBar>
    </_SiteHeaderRoot>
  );
};
