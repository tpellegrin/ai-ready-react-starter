import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import { useOwnLocation } from './ownLocation';

/**
 * Leads on to another address, which takes the place of this one.
 *
 * React Router's <Navigate> goes once. If somebody asks for the same address
 * again before the next page is there, it stays, and people are left with an
 * empty page. This one goes again, but never from a page that is fading out.
 */
export const Redirect = ({ to }: { to: string }) => {
  const navigate = useNavigate();
  const { location, isCurrent } = useOwnLocation();
  useEffect(() => {
    if (!isCurrent || to === `${location.pathname}${location.search}`) return;
    navigate(to, { replace: true });
  }, [navigate, to, location, isCurrent]);
  return null;
};
