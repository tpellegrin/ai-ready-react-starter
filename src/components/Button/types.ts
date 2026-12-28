import type { AnchorHTMLAttributes, ReactNode } from 'react';
import type { To } from 'react-router-dom';

import type { ButtonBaseProps } from 'components/ButtonBase';

export type ButtonSize = 'small' | 'smallTight' | 'medium';
/** `quiet` has no box until it is pointed at: repeated actions, e.g. in rows. */
export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'accent'
  | 'quiet';

type LookProps = {
  /** Visible text and accessible name. For icon-only buttons pass `aria-label`. */
  label: string;
  size?: ButtonSize | undefined;
  variant?: ButtonVariant | undefined;
  /** Shrink to content width instead of filling the container. */
  isCompact?: boolean | undefined;
  /** Decorative icon before the label (hidden from assistive technology). */
  startIcon?: ReactNode;
  /** Decorative icon after the label (hidden from assistive technology). */
  endIcon?: ReactNode;
};

/** A link's own attributes, and where it leads. */
export type LinkProps = Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  'href' | 'children'
> &
  LookProps &
  (
    | { /** A page of the app. */ to: To; href?: never }
    | { /** Any other address. */ href: string; to?: never }
  );

export type Props = Omit<ButtonBaseProps, 'children'> &
  LookProps & {
    /**
     * An action is in flight: shows a spinner, ignores further activation and
     * sets aria-disabled while keeping focus (unlike `disabled`). Pass it for
     * everything that must not happen twice: a quick second tap is then
     * ignored as well.
     */
    isPending?: boolean | undefined;
    /**
     * Unavailable for now but still focusable, so keyboard users keep their
     * place (e.g. "Next" on the last page). Ignores activation. Use `disabled`
     * when the button may leave the tab order.
     */
    'aria-disabled'?: boolean | 'true' | 'false' | undefined;
    /** Label while pending (e.g. "Saving…"); defaults to `label`. */
    pendingLabel?: string | undefined;
  };
