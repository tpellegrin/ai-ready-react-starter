import { Button } from 'components/Button';
import { Icon } from 'components/Icon';
import { formatNumber } from 'i18n';
import { useI18n } from 'i18n/provider';

import { Control } from '../common/Control';
import { useComboboxLogic } from './logic';
import {
  _ComboboxHint,
  _ComboboxList,
  _ComboboxOption,
  _ComboboxPopup,
  _ComboboxRoot,
  _ComboboxStatus,
  _ComboboxToggle,
} from './styles';
import type { ComboboxProps } from './types';

/**
 * Choose one of many by typing: a customer, a product, a city. For options
 * that come from a server; for a short, fixed list use Select.
 *
 * ```tsx
 * <Field label={t('…')} error={message}>
 *   {(control) => (
 *     <Combobox {...control} value={customer} onChange={setCustomer}
 *       options={query.data ?? []} onSearch={setTerm}
 *       isLoading={query.isFetching} getKey={(c) => c.id} getLabel={(c) => c.name} />
 *   )}
 * </Field>
 * ```
 */
export const Combobox = <TOption,>(props: ComboboxProps<TOption>) => {
  const {
    value,
    options,
    getKey,
    getLabel,
    renderOption = getLabel,
    error,
    onRetry,
    hasMore = false,
    placeholder,
    disabled = false,
    controlSize = 'medium',
    name,
    onBlur,
    ref,
    'aria-label': ariaLabel,
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid,
    'aria-required': ariaRequired,
  } = props;
  const { t, lang } = useI18n();
  const {
    isOpen,
    isPending,
    highlightedIndex,
    onType,
    getInputProps,
    getItemProps,
    getMenuProps,
    getToggleButtonProps,
  } = useComboboxLogic(props);

  const { id: inputId, ...inputProps } = getInputProps({
    ...(ref ? { ref } : {}),
    ...(onBlur ? { onBlur } : {}),
    disabled,
    onChange: (event) => onType(event.currentTarget.value),
    // Typing replaces a chosen option instead of adding to its name.
    onClick: (event) => {
      if (!isOpen) event.currentTarget.select();
    },
    onKeyDown: (event) => {
      if (event.key === 'Enter' && isOpen && error) onRetry?.();
    },
  });
  // The popup is "inside" (its button too); only the list is the listbox.
  const { ref: popupRef, ...listProps } = getMenuProps({
    'aria-labelledby': inputId,
  }) as ReturnType<typeof getMenuProps> & {
    ref: (popup: HTMLElement | null) => void;
  };
  const isEmpty = !isPending && !error && options.length === 0;
  const hint = error
    ? error
    : isPending && !options.length
      ? t('common.status.loading')
      : isEmpty
        ? t('common.combobox.empty')
        : hasMore && !isPending
          ? t('common.combobox.more')
          : null;

  return (
    <_ComboboxRoot>
      <Control size={controlSize} disabled={disabled}>
        <Control.Field
          {...inputProps}
          id={inputId}
          name={name}
          placeholder={placeholder}
          aria-label={ariaLabel}
          // The label comes from Field (`htmlFor`), not from Downshift.
          aria-labelledby={undefined}
          aria-describedby={ariaDescribedBy}
          aria-invalid={ariaInvalid}
          aria-required={ariaRequired}
        />
        <_ComboboxToggle
          {...getToggleButtonProps({
            disabled,
            'aria-label': t('common.combobox.toggle'),
          })}
        >
          <Icon name="chevronDown" />
        </_ComboboxToggle>
      </Control>
      <_ComboboxPopup
        ref={popupRef}
        hidden={!isOpen}
        // Focus stays in the text field, whatever is pressed in here.
        onMouseDown={(event) => event.preventDefault()}
      >
        <_ComboboxList
          {...listProps}
          hidden={!!error || !options.length}
          $isPending={isPending}
        >
          {isOpen && !error
            ? options.map((option, index) => (
                <_ComboboxOption
                  key={getKey(option)}
                  {...getItemProps({ item: option, index })}
                  $isHighlighted={index === highlightedIndex}
                >
                  <span>{renderOption(option)}</span>
                  {value && getKey(value) === getKey(option) ? (
                    <Icon name="check" />
                  ) : null}
                </_ComboboxOption>
              ))
            : null}
        </_ComboboxList>
        {hint ? (
          <_ComboboxHint>
            {hint}
            {error && onRetry ? (
              <Button
                isCompact
                size="smallTight"
                variant="secondary"
                tabIndex={-1}
                label={t('common.actions.tryAgain')}
                onClick={onRetry}
              />
            ) : null}
          </_ComboboxHint>
        ) : null}
      </_ComboboxPopup>
      <_ComboboxStatus role="status">
        {!isOpen
          ? null
          : error
            ? `${error} ${t('common.combobox.retryHint')}`
            : isPending
              ? t('common.status.loading')
              : isEmpty
                ? t('common.combobox.empty')
                : t('common.combobox.count', {
                    count: formatNumber(options.length, { locale: lang }),
                  })}
      </_ComboboxStatus>
    </_ComboboxRoot>
  );
};

export type { ComboboxProps } from './types';
