import { Disclosure } from 'components/Disclosure';
import { Text } from 'components/Text';

type Props = {
  /** Localized question and answer. */
  answers: ReadonlyArray<{ id: string; question: string; answer: string }>;
};

/** With a shared `name`, opening one answer closes the others. */
export const Answers = ({ answers }: Props) =>
  answers.map(({ id, question, answer }) => (
    <Disclosure key={id} name="answers" summary={question}>
      <Text>{answer}</Text>
    </Disclosure>
  ));
