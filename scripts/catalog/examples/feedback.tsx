import { Button } from 'components/Button';
import { Flex } from 'components/Flex';
import { InlineAlert } from 'components/InlineAlert';
import { useToast } from 'components/Toast';
import { useI18n } from 'i18n/provider';

type Props = {
  /** Localized: t('items.toast.saved'). */
  saved: string;
  /** Localized reason, or null when nothing went wrong. */
  problem: string | null;
};

/** Good news may disappear; a problem stays until it is solved. */
export const Feedback = ({ saved, problem }: Props) => {
  const { t } = useI18n();
  const { showToast } = useToast();
  return (
    <Flex>
      {problem ? <InlineAlert tone="error">{problem}</InlineAlert> : null}
      <Button
        isCompact
        label={t('common.actions.save')}
        onClick={() => showToast({ title: saved })}
      />
    </Flex>
  );
};
