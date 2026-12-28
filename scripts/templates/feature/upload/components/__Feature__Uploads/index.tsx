import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { getErrorMessageKey, getWriteErrorMessageKey } from 'api/http';
import { describeQuery } from 'api/queryView';
import { Button } from 'components/Button';
import { ErrorState } from 'components/ErrorState';
import { Field } from 'components/Form/Field';
import { FileInput } from 'components/Form/FileInput';
import { InlineAlert } from 'components/InlineAlert';
import { LoadingState } from 'components/LoadingState';
import { OutdatedNotice } from 'components/OutdatedNotice';
import { Spinner } from 'components/Spinner';
import { Text } from 'components/Text';
import { formatDate, formatFileSize } from 'i18n';
import { useI18n } from 'i18n/provider';
import { runDetached } from 'utils/async';

import {
  __ENTITY___MAX_BYTES,
  __ENTITY___TYPES,
  find__Entity__Problem,
  type __Entity__Problem,
} from '../../model';
import { __feature__Query, use__Entity__Upload } from '../../queries';
import {
  ___Feature__UploadsList,
  ___Feature__UploadsMeta,
  ___Feature__UploadsRoot,
  ___Feature__UploadsRow,
} from './styles';

// gen:child-start
type Props = {
  /** The record the files belong to (its id in /__parent__). */
  parentId: string;
};

/** The files of one record, and a way to add one. */
export const __Feature__Uploads = ({ parentId }: Props) => {
  const { t, lang } = useI18n();
  const query = useQuery(__feature__Query(parentId));
  const upload = use__Entity__Upload(parentId);
// gen:child-end
// gen:alone-start
/** The files that are there, and a way to add one. */
export const __Feature__Uploads = () => {
  const { t, lang } = useI18n();
  const query = useQuery(__feature__Query());
  const upload = use__Entity__Upload();
// gen:alone-end
  const view = describeQuery(query);
  const [problem, setProblem] = useState<__Entity__Problem | null>(null);
  const reload = () => runDetached(query.refetch());
  const maxSize = formatFileSize(__ENTITY___MAX_BYTES, { locale: lang });

  return (
    <___Feature__UploadsRoot>
      <Text as="h2" variant="headingXsBold">
        {t('__feature__.title')}
      </Text>

      <Field
        label={t('__feature__.upload.label')}
        description={t('__feature__.upload.description', { size: maxSize })}
        error={
          problem
            ? t(`__feature__.problem.${problem}`, { size: maxSize })
            : undefined
        }
      >
        {(control) => (
          <FileInput
            {...control}
            accept={__ENTITY___TYPES.join(',')}
            disabled={upload.isUploading}
            onSelect={(file) => {
              const found = find__Entity__Problem(file);
              setProblem(found);
              if (!found) upload.start(file);
            }}
          />
        )}
      </Field>

      {/* Always there, so a screen reader hears that an upload began. */}
      <div role="status">
        {upload.isUploading ? (
          <___Feature__UploadsRow as="div">
            <Spinner />
            <Text as="span">
              {t('__feature__.upload.sending', {
                name: upload.file?.name ?? '',
              })}
            </Text>
            <Button
              isCompact
              size="small"
              variant="secondary"
              label={t('common.actions.cancel')}
              onClick={upload.cancel}
            />
          </___Feature__UploadsRow>
        ) : null}
      </div>
      {upload.error ? (
        <InlineAlert
          tone="error"
          title={t('__feature__.upload.failed', {
            name: upload.file?.name ?? '',
          })}
          actions={
            <>
              <Button
                isCompact
                size="small"
                variant="secondary"
                label={t('common.actions.tryAgain')}
                onClick={upload.retry}
              />
              <Button
                isCompact
                size="small"
                variant="quiet"
                label={t('common.actions.cancel')}
                onClick={upload.dismiss}
              />
            </>
          }
        >
          {t(getWriteErrorMessageKey(upload.error))}
        </InlineAlert>
      ) : null}

      {view.status === 'loading' ? (
        <LoadingState label={t('__feature__.list.loading')} />
      ) : null}
      {view.status === 'error' ? (
        <ErrorState
          title={t('__feature__.list.errorTitle')}
          description={t(getErrorMessageKey(view.error))}
          onRetry={reload}
          isRetrying={query.isFetching}
        />
      ) : null}
      {view.status === 'ready' && view.refreshError ? (
        <OutdatedNotice
          reason={t(getErrorMessageKey(view.refreshError))}
          onRefresh={reload}
          isRefreshing={query.isFetching}
        />
      ) : null}
      {view.status === 'ready' && view.data.length === 0 ? (
        <Text color="secondary">{t('__feature__.list.empty')}</Text>
      ) : null}
      {view.status === 'ready' && view.data.length > 0 ? (
        <___Feature__UploadsList aria-label={t('__feature__.title')}>
          {view.data.map(({ id, name, size, uploadedAt }) => (
            <___Feature__UploadsRow key={id}>
              <Text as="span">{name}</Text>
              <___Feature__UploadsMeta>
                {formatFileSize(size, { locale: lang })} ·{' '}
                {formatDate(uploadedAt, { locale: lang })}
              </___Feature__UploadsMeta>
            </___Feature__UploadsRow>
          ))}
        </___Feature__UploadsList>
      ) : null}
    </___Feature__UploadsRoot>
  );
};
