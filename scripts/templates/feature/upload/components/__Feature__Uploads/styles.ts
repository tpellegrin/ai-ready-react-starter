import { styled } from 'styled-components';

import { typography } from 'styles/themes/typography';

export const ___Feature__UploadsRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.sm};
  width: 100%;
`;

export const ___Feature__UploadsList = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const ___Feature__UploadsRow = styled.li`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacers.xxs} ${({ theme }) => theme.spacers.sm};
  align-items: center;
  min-height: 2.75rem;
  overflow-wrap: anywhere;

  > :last-child {
    margin-inline-start: auto;
  }

  & + & {
    border-top: 0.0625rem solid ${({ theme }) => theme.colors.border.default};
  }
`;

export const ___Feature__UploadsMeta = styled.span`
  ${typography.captionMd}

  color: ${({ theme }) => theme.colors.text.secondary};
`;
