import { useRef, type MouseEvent } from 'react';

import { Spinner } from 'components/Spinner';

import {
  _ButtonIcon,
  _ButtonLabel,
  _ButtonLinkRoot,
  _ButtonRoot,
} from './styles';
import type { LinkProps, Props } from './types';

export const Button = ({
  size = 'medium',
  variant = 'primary',
  isCompact = false,
  label,
  startIcon,
  endIcon,
  disabled,
  isPending,
  pendingLabel,
  'aria-disabled': ariaDisabled,
  onClick,
  ...baseProps
}: Props) => {
  const isInactive = ariaDisabled === true || ariaDisabled === 'true';
  // The pending state follows a moment after the click, and a busy phone may
  // deliver the second tap before that.
  const isStarting = useRef(false);
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    // All stay focusable but must not act (or submit twice).
    if (isPending || isInactive || isStarting.current) {
      event.preventDefault();
      return;
    }
    // Only where something is started: "Next, next" is two clicks.
    isStarting.current = isPending !== undefined;
    try {
      onClick?.(event);
    } finally {
      // Behind the timer with which TanStack Query reports a mutation.
      window.setTimeout(() => {
        isStarting.current = false;
      }, 0);
    }
  };

  const leading = isPending ? <Spinner /> : startIcon;

  return (
    <_ButtonRoot
      {...baseProps}
      disabled={disabled}
      aria-disabled={isPending || isInactive || undefined}
      onClick={handleClick}
      $size={size}
      $variant={variant}
      $isCompact={isCompact}
      $isDisabled={!!disabled || isInactive}
      $isPending={!!isPending}
    >
      {leading ? <_ButtonIcon aria-hidden="true">{leading}</_ButtonIcon> : null}
      <_ButtonLabel
        forwardedAs="span"
        variant={size === 'smallTight' ? 'captionMdBold' : 'bodyMdBold'}
        truncate
      >
        {isPending ? (pendingLabel ?? label) : label}
      </_ButtonLabel>
      {endIcon ? <_ButtonIcon aria-hidden="true">{endIcon}</_ButtonIcon> : null}
    </_ButtonRoot>
  );
};

Button.displayName = 'Button';

/**
 * A link with the look of a Button: the main step of a page when that step
 * is another page ("Start free trial", "Sign in"). It announces itself as a
 * link and opens in a new tab like one; a Button does something here.
 */
export const ButtonLink = ({
  size = 'medium',
  variant = 'primary',
  isCompact = false,
  label,
  startIcon,
  endIcon,
  ...linkProps
}: LinkProps) => (
  <_ButtonLinkRoot
    {...linkProps}
    $size={size}
    $variant={variant}
    $isCompact={isCompact}
    $isDisabled={false}
    $isPending={false}
  >
    {startIcon ? (
      <_ButtonIcon aria-hidden="true">{startIcon}</_ButtonIcon>
    ) : null}
    <_ButtonLabel
      forwardedAs="span"
      variant={size === 'smallTight' ? 'captionMdBold' : 'bodyMdBold'}
    >
      {label}
    </_ButtonLabel>
    {endIcon ? <_ButtonIcon aria-hidden="true">{endIcon}</_ButtonIcon> : null}
  </_ButtonLinkRoot>
);

ButtonLink.displayName = 'ButtonLink';
