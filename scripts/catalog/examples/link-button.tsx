import { ButtonLink } from 'components/Button';
import { Flex } from 'components/Flex';

type Props = {
  /** Localized: t('public.home.start'), … */
  labels: { start: string; docs: string };
};

/** The main action of a page, and one that leaves the site. */
export const Actions = ({ labels }: Props) => (
  <Flex direction="row" gap="sm" flexWrap="wrap">
    <ButtonLink isCompact to="/about" label={labels.start} />
    <ButtonLink
      isCompact
      variant="secondary"
      href="https://example.com/docs"
      label={labels.docs}
    />
  </Flex>
);
