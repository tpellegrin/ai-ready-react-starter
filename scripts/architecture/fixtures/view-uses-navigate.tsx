// @fixture-path src/views/__arch__/MovedPage.tsx
// @expect no-restricted-imports: Lead on to another address with <Redirect to>
// <Navigate> goes once: asked twice, people are left with an empty page.
import { Navigate } from 'react-router-dom';

import { paths } from 'globals/paths';

export const MovedPage = () => <Navigate to={paths.index} replace />;
