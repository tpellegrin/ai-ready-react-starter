import { useId, type Ref } from 'react';

import { Icon } from 'components/Icon';
import { formatFileSize } from 'i18n';
import { useI18n } from 'i18n/provider';

import type { FieldControlProps } from '../Field';
import {
  _FileInputButton,
  _FileInputField,
  _FileInputHint,
  _FileInputRoot,
  _FileInputVisual,
} from './styles';

type Props = Omit<FieldControlProps, 'id'> & {
  id?: string | undefined;
  /** Called with the file the user chose or dropped here. */
  onSelect: (file: File) => void;
  /** Shown as the chosen file, in a form that sends it later. */
  file?: File | null | undefined;
  /**
   * Preselects types in the picker ("application/pdf,.csv"). A dropped file
   * can still be anything: check its type and size before you use it.
   */
  accept?: string | undefined;
  disabled?: boolean | undefined;
  name?: string | undefined;
  onBlur?: (() => void) | undefined;
  ref?: Ref<HTMLInputElement> | undefined;
};

/**
 * One file, chosen or dropped. The browser's own file field lies invisibly
 * over the picture of one, so the picker, dropping, the keyboard and screen
 * readers work as people know them. Label, help and errors: Field.
 */
export const FileInput = ({
  onSelect,
  file,
  'aria-describedby': describedBy,
  ...field
}: Props) => {
  const { t, lang } = useI18n();
  const hintId = useId();
  return (
    <_FileInputRoot>
      <_FileInputField
        {...field}
        type="file"
        aria-describedby={[describedBy, hintId].filter(Boolean).join(' ')}
        onClick={(event) => {
          // Choosing the same file again (after a failure) counts, too.
          event.currentTarget.value = '';
        }}
        onChange={(event) => {
          const [chosen] = event.currentTarget.files ?? [];
          if (chosen) onSelect(chosen);
        }}
      />
      <_FileInputVisual>
        <_FileInputButton aria-hidden="true">
          <Icon name="upload" />
          {t('common.file.choose')}
        </_FileInputButton>
        <_FileInputHint id={hintId} $isFile={!!file}>
          {file
            ? `${file.name} (${formatFileSize(file.size, { locale: lang })})`
            : t('common.file.drop')}
        </_FileInputHint>
      </_FileInputVisual>
    </_FileInputRoot>
  );
};
