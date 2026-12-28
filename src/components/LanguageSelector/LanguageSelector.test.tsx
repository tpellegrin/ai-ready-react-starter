import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { translate } from 'i18n';
import { useI18n } from 'i18n/provider';
import { renderWithProviders } from 'test/utils';

import { LanguageSelector } from './index';

// Any product's list behaves like this one.
const offered = vi.hoisted(() => ['en-US', 'pseudo']);
vi.mock('i18n/languages', () => ({
  LANGUAGES: {
    'en-US': { name: 'English', currency: 'USD' },
    pseudo: { name: 'Pseudo', currency: 'USD' },
  },
  OFFERED_LOCALES: offered,
  DEFAULT_LOCALE: 'en-US',
}));

const CurrentTitle = () => {
  const { t } = useI18n();
  return <h1>{t('common.actions.save')}</h1>;
};

describe('LanguageSelector', () => {
  it('is a labelled native select that switches the interface language', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <LanguageSelector />
        <CurrentTitle />
      </>,
    );
    const select = screen.getByRole('combobox', { name: 'Language selector' });
    expect(select).toHaveDisplayValue('English');
    expect(screen.getByRole('heading', { name: 'Save' })).toBeInTheDocument();

    await user.selectOptions(select, 'Pseudo');
    expect(
      screen.getByRole('heading', {
        name: translate('pseudo', 'common.actions.save'),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', {
        name: translate('pseudo', 'flow.common.language.selectorAria'),
      }),
    ).toHaveDisplayValue('Pseudo');
    expect(document.documentElement).toHaveAttribute('lang', 'pseudo');
  });

  it('is not there when there is nothing to choose', () => {
    offered.splice(1);
    renderWithProviders(<LanguageSelector />);
    expect(screen.queryByRole('combobox')).toBeNull();
  });
});
