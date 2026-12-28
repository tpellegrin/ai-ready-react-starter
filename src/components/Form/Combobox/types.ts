import type { ReactNode, Ref } from 'react';

import type { ControlSize } from '../common/Control';
import type { FieldControlProps } from '../Field';

export type ComboboxProps<TOption> = Omit<FieldControlProps, 'id'> & {
  id?: string | undefined;
  /** The chosen option. */
  value: TOption | null;
  /** `null` when the text was emptied. */
  onChange: (option: TOption | null) => void;
  /**
   * What matches the last `onSearch` term. The caller loads or filters: this
   * component never decides what matches.
   */
  options: readonly TOption[];
  getKey: (option: TOption) => string;
  /** The text shown in the field, and by default in the list. */
  getLabel: (option: TOption) => string;
  /** More than the label in the list, e.g. a second line. */
  renderOption?: ((option: TOption) => ReactNode) | undefined;
  /**
   * Find options for this term: '' when the list opens, then what is typed,
   * after a pause. Nothing is asked for before the first opening.
   */
  onSearch: (term: string) => void;
  /** The options for the last term are on their way. */
  isLoading?: boolean | undefined;
  /** The options could not be loaded: a localized reason. */
  error?: string | undefined;
  /** Load again; offered with `error`. */
  onRetry?: (() => void) | undefined;
  /** There are more matches than options: asks to keep typing. */
  hasMore?: boolean | undefined;
  /** Pause before searching, in ms. */
  delayMs?: number | undefined;
  placeholder?: string | undefined;
  disabled?: boolean | undefined;
  controlSize?: ControlSize | undefined;
  name?: string | undefined;
  onBlur?: (() => void) | undefined;
  /** The text field, e.g. for a form library to focus. */
  ref?: Ref<HTMLInputElement> | undefined;
  'aria-label'?: string | undefined;
};
