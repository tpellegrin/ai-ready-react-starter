import { styled } from 'styled-components';

/** In the middle of the window, a little above it: there it looks centered. */
export const _SignInRoot = styled.main`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: ${({ theme }) => theme.spacers.md};
  width: 100%;
  max-width: calc(20rem + 2 * ${({ theme }) => theme.spacers.lg});
  min-height: 100dvh;
  margin-inline: auto;
  padding: ${({ theme }) => theme.spacers.lg} ${({ theme }) => theme.spacers.lg}
    12dvh;
`;

export const _SignInForm = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacers.md};
`;
