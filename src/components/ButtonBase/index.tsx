import { useCallback, useRef, type MouseEvent } from 'react';

import { assignRef } from 'utils/react';

import { _ButtonBaseRoot } from './styles';
import type { Props } from './types';

export const ButtonBase = ({
  ref,
  type = 'button',
  blurDelay = 0,
  blurOnClick,
  stopPropagation,
  isFullWidth,
  onClick,
  onMouseDown,
  ...rest
}: Props) => {
  const localRef = useRef<HTMLButtonElement | null>(null);
  const lastPress = useRef<Event | null>(null);

  const setRef = useCallback(
    (node: HTMLButtonElement | null) => {
      localRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (stopPropagation) event.stopPropagation();
      if (blurOnClick) {
        window.setTimeout(() => localRef.current?.blur(), blurDelay);
      } else if (event.detail > 0 && !lastPress.current?.defaultPrevented) {
        // Safari does not focus a button that is clicked or tapped, so a
        // dialog it opens would have nothing to return the focus to. Only
        // for pointers (detail): Enter in a form also "clicks" its submit
        // button, and there the focus belongs to the field. As everywhere,
        // a prevented press (a list below a text field) moves no focus.
        event.currentTarget.focus({ preventScroll: true });
      }
      onClick?.(event);
    },
    [stopPropagation, blurOnClick, blurDelay, onClick],
  );

  return (
    <_ButtonBaseRoot
      {...rest}
      ref={setRef}
      type={type}
      onMouseDown={(event) => {
        // Read at the click: elements around the button see it later.
        lastPress.current = event.nativeEvent;
        onMouseDown?.(event);
      }}
      onClick={handleClick}
      $isFullWidth={isFullWidth}
    />
  );
};

ButtonBase.displayName = 'ButtonBase';

export type { Props as ButtonBaseProps } from './types';
