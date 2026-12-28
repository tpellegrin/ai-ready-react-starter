import { Button } from 'components/Button';
import { PageHeader } from 'components/PageHeader';
import {
  AddExpenseDialog,
  ExpenseSummary,
  ExpensesPanel,
} from 'features/expenses';
import { useI18n } from 'i18n/provider';

import { UserPageLayout } from '../common/UserPageLayout';

import { useExpensesPage } from './logic';

/**
 * Route-level page (paths.expenses): the heading with the add action, the
 * totals and the filtered list. The status filter lives in the URL; data,
 * forms and domain logic are the expenses feature's.
 */
export function Expenses() {
  const { t } = useI18n();
  const page = useExpensesPage();
  return (
    <UserPageLayout>
      <PageHeader
        title={t('user.expenses.title')}
        description={t('user.expenses.intro')}
        actions={
          <Button
            isCompact
            label={t('expenses.actions.add')}
            onClick={page.openAdd}
          />
        }
      />
      <ExpenseSummary />
      <ExpensesPanel
        filter={page.filter}
        onFilterChange={page.setFilter}
        onAdd={page.openAdd}
      />
      <AddExpenseDialog open={page.isAdding} onOpenChange={page.setAdding} />
    </UserPageLayout>
  );
}
