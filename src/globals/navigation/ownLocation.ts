import { useState } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * The address of the page that asks. While a page fades out, the router is
 * at the next one already: whatever a page decides by its address, it decides
 * by this one, and `isCurrent` says whether it is still the one on screen.
 */
export const useOwnLocation = () => {
  const location = useLocation();
  const [own, setOwn] = useState(location);
  const isCurrent = location.pathname === own.pathname;
  if (isCurrent && location !== own) setOwn(location);
  return { location: own, isCurrent };
};
