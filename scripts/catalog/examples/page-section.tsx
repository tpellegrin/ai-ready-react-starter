import { ButtonLink } from 'components/Button';
import { Flex } from 'components/Flex';
import { Section } from 'components/Section';
import { Text } from 'components/Text';

type Props = {
  /** Localized: t('site.start.title'), … */
  labels: { title: string; intro: string; action: string; facts: string };
  actionTo: string;
};

/** Bands of one page, from edge to edge: their content lines up by itself. */
export const Opening = ({ labels, actionTo }: Props) => (
  <>
    {/* Text, buttons, fields and lines take the ink that is readable here. */}
    <Section tone="accent" aria-labelledby="opening">
      <Flex>
        <Text as="h1" id="opening" variant="accentXl">
          {labels.title}
        </Text>
        <Text variant="bodyLg">{labels.intro}</Text>
        <ButtonLink isCompact to={actionTo} label={labels.action} />
      </Flex>
    </Section>
    <Section tone="inverse" aria-labelledby="facts">
      <Text as="h2" id="facts" variant="headingLg">
        {labels.facts}
      </Text>
    </Section>
  </>
);
