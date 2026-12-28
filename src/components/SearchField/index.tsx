import { useEffect, useRef, useState } from 'react';

import { Field } from 'components/Form/Field';
import { Input } from 'components/Form/Input';

import { _SearchFieldRoot } from './styles';

type Props = {
  label: string;
  /** The applied search term (e.g. from the URL). */
  value: string;
  /** Called with the trimmed term after a pause in typing, or on Enter. */
  onSearch: (value: string) => void;
  /** Pause before searching, in ms. */
  delayMs?: number | undefined;
};

/**
 * Search box for a list on the same page. It keeps what is typed to itself
 * and applies it after a pause, so a request (and URL change) happens per
 * term, not per key. When the applied term changes elsewhere (Back, "Clear
 * filters") the box follows.
 */
export const SearchField = ({
  label,
  value,
  onSearch,
  delayMs = 300,
}: Props) => {
  const [draft, setDraft] = useState(value);
  const [applied, setApplied] = useState(value);
  if (value !== applied) {
    // Ours, coming back: keep the text as typed ("ink " while searching
    // "ink"). Anything else replaces it.
    if (value !== draft.trim()) setDraft(value);
    setApplied(value);
  }

  // The pause can outlive this render: search with what is true by then, not
  // with the props of the last key press (the user may have left the page).
  const latest = useRef({ value, onSearch });
  useEffect(() => {
    latest.current = { value, onSearch };
  });
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const search = (text: string) => {
    window.clearTimeout(timer.current);
    const term = text.trim();
    if (term !== latest.current.value) latest.current.onSearch(term);
  };

  return (
    <_SearchFieldRoot
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        search(draft);
      }}
    >
      <Field label={label}>
        {(control) => (
          <Input
            {...control}
            type="search"
            controlSize="small"
            autoComplete="off"
            enterKeyHint="search"
            value={draft}
            onChange={(event) => {
              const text = event.target.value;
              setDraft(text);
              window.clearTimeout(timer.current);
              timer.current = window.setTimeout(() => search(text), delayMs);
            }}
          />
        )}
      </Field>
    </_SearchFieldRoot>
  );
};
