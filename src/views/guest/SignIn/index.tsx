import { Button } from 'components/Button';
import { Field } from 'components/Form/Field';
import { Input } from 'components/Form/Input';
import { InlineAlert } from 'components/InlineAlert';
import { PageTitle } from 'components/PageTitle';
import { Text } from 'components/Text';
import { appConfig } from 'config';
import { useFieldErrorMessage } from 'forms';
import { useI18n } from 'i18n/provider';

import { useSignInForm } from './logic';
import { _SignInForm, _SignInRoot } from './styles';

export function SignIn() {
  const { t } = useI18n();
  const fieldError = useFieldErrorMessage();
  const { form, formErrorKey, noticeKey, isSubmitting, onSubmit } =
    useSignInForm();
  const { errors } = form.formState;

  return (
    <_SignInRoot>
      <PageTitle>{t('auth.signIn.title')}</PageTitle>
      <div>
        <Text variant="bodyMdBold" color="secondary">
          {appConfig.appName}
        </Text>
        <Text as="h1" variant="headingLg">
          {t('auth.signIn.title')}
        </Text>
      </div>
      {/* starter:demo-start */}
      {appConfig.demoMode ? (
        <Text variant="bodyMd">{t('auth.signIn.demoMessage')}</Text>
      ) : null}
      {/* starter:demo-end */}
      {noticeKey ? <InlineAlert tone="info">{t(noticeKey)}</InlineAlert> : null}

      <_SignInForm noValidate onSubmit={onSubmit}>
        <Field
          label={t('common.labels.email')}
          error={fieldError(errors.email)}
          required
        >
          {(control) => (
            <Input
              {...control}
              {...form.register('email')}
              type="email"
              autoComplete="email"
            />
          )}
        </Field>
        <Field
          label={t('common.labels.password')}
          error={fieldError(errors.password)}
          required
        >
          {(control) => (
            <Input
              {...control}
              {...form.register('password')}
              type="password"
              autoComplete="current-password"
            />
          )}
        </Field>

        {formErrorKey ? (
          <InlineAlert tone="error">{t(formErrorKey)}</InlineAlert>
        ) : null}

        <Button
          type="submit"
          label={t('auth.signIn.submit')}
          isPending={isSubmitting}
          pendingLabel={t('auth.signIn.submitting')}
        />
      </_SignInForm>
    </_SignInRoot>
  );
}
