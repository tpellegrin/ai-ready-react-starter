import { styled } from 'styled-components';

import { choiceControl } from 'styles/mixins';
import { typography } from 'styles/themes/typography';

export const _CheckboxRoot = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacers.xs};
`;

export const _CheckboxInput = styled.input`
  ${choiceControl('check')};
`;

export const _CheckboxText = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.xxxs};
`;

export const _CheckboxLabel = styled.label`
  ${typography.bodyMd};

  color: ${({ theme }) => theme.colors.text.primary};
  cursor: pointer;
`;

export const _CheckboxHint = styled.p<{ $isError?: boolean | undefined }>`
  ${typography.captionMd};

  margin: 0;
  color: ${({ theme, $isError }) =>
    $isError ? theme.colors.feedback.error.text : theme.colors.text.secondary};
`;
