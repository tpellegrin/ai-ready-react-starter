import { useCombobox } from 'downshift';
import { useEffect, useId, useRef, useState } from 'react';

import type { ComboboxProps } from './types';

type LogicProps<TOption> = Pick<
  ComboboxProps<TOption>,
  | 'id'
  | 'value'
  | 'onChange'
  | 'options'
  | 'getKey'
  | 'getLabel'
  | 'onSearch'
  | 'isLoading'
  | 'error'
  | 'onRetry'
  | 'delayMs'
>;

const { stateChangeTypes } = useCombobox;

/**
 * Downshift's combobox (ARIA 1.2 pattern: focus stays in the text field)
 * with the rules a server search needs:
 *
 * - Enter chooses the highlighted option, and there is none until the list
 *   belongs to what is typed. A click chooses what it hits, at any time.
 * - Only Enter and a click choose. Leaving the field restores the chosen
 *   option's text; emptying the text is how to choose nothing.
 */
export const useComboboxLogic = <TOption>({
  id,
  value,
  onChange,
  options,
  getKey,
  getLabel,
  onSearch,
  isLoading = false,
  error,
  onRetry,
  delayMs = 300,
}: LogicProps<TOption>) => {
  const generatedId = useId();
  /** The term `options` answer; null before the list was ever opened. */
  const [term, setTerm] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const isPending = isLoading || term === null || typed.trim() !== term;

  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const search = (text: string) => {
    window.clearTimeout(timer.current);
    const next = text.trim();
    setTyped(text);
    if (next === term) {
      // Same question: ask again only if there was no answer.
      if (error) onRetry?.();
      return;
    }
    setTerm(next);
    onSearch(next);
  };

  // New results: the best match is ready for Enter. Compared by key, because
  // callers may pass a new array on every render.
  const results = isPending || error ? null : options.map(getKey).join('\n');
  const [shownResults, setShownResults] = useState(results);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  if (results !== shownResults) {
    setShownResults(results);
    setHighlightedIndex(results && term ? 0 : -1);
  }

  const labelOf = (option: TOption | null) => (option ? getLabel(option) : '');
  const keyOf = (option: TOption | null) => (option ? getKey(option) : null);
  /** The value the text was last written for, by the user or from outside. */
  const written = useRef(keyOf(value));
  const combobox = useCombobox<TOption>({
    inputId: id ?? generatedId,
    items: [...options],
    itemToString: labelOf,
    itemToKey: keyOf,
    selectedItem: value,
    highlightedIndex: isPending ? -1 : highlightedIndex,
    onHighlightedIndexChange: (change) =>
      setHighlightedIndex(change.highlightedIndex),
    onSelectedItemChange: ({ selectedItem }) => {
      written.current = keyOf(selectedItem);
      onChange(selectedItem);
    },
    onIsOpenChange: ({ isOpen, type }) => {
      // Opened by typing: the pause decides when to search.
      if (isOpen && type !== stateChangeTypes.InputChange) search('');
      if (!isOpen) window.clearTimeout(timer.current);
    },
    stateReducer: (state, { type, changes }) => {
      const restored = {
        ...changes,
        selectedItem: state.selectedItem,
        inputValue: labelOf(state.selectedItem),
      };
      switch (type) {
        case stateChangeTypes.InputBlur:
        case stateChangeTypes.InputKeyDownEscape:
          return restored;
        case stateChangeTypes.InputKeyDownEnter:
          // Nothing to choose (yet): keep the list open.
          return state.highlightedIndex < 0 ? { ...state } : changes;
        case stateChangeTypes.InputClick:
          // Moving the caret is no reason to close the list.
          return { ...changes, isOpen: true };
        case stateChangeTypes.InputChange:
          return changes.inputValue?.trim() === ''
            ? { ...changes, selectedItem: null }
            : changes;
        default:
          return changes;
      }
    },
  });

  // A value set from outside, such as a form that is emptied after saving,
  // shows in the field. Downshift does this too, but forgets the old value
  // when the pointer leaves the closing list before the new one is back.
  const { setInputValue } = combobox;
  const [valueKey, label] = [keyOf(value), labelOf(value)];
  useEffect(() => {
    if (written.current === valueKey) return;
    written.current = valueKey;
    setInputValue(label);
  }, [valueKey, label, setInputValue]);

  return {
    ...combobox,
    isPending,
    onType: (text: string) => {
      setTyped(text);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => search(text), delayMs);
    },
  };
};
