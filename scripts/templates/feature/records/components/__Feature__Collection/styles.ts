import { styled } from 'styled-components';

import { typography } from 'styles/themes/typography';

export const ___Feature__CollectionRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.md};
  width: 100%;
`;

/** One row; on a phone the search takes the first one. */
export const ___Feature__CollectionToolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: ${({ theme }) => theme.spacers.sm};

  /* The main action, at the end of the row. */
  > button {
    margin-inline-start: auto;
  }
`;

export const ___Feature__CollectionSearch = styled.div`
  flex: 1 1 14rem;
  max-width: 24rem;
`;

export const ___Feature__CollectionFilter = styled.div`
  flex: 0 1 11rem;
`;

export const ___Feature__CollectionSummary = styled.p`
  ${typography.captionMd}

  margin: 0;
  color: ${({ theme }) => theme.colors.text.secondary};

  &:empty {
    display: none;
  }
`;
// gen:write-start

export const ___Feature__CollectionActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacers.xxs};
`;
// gen:write-end
