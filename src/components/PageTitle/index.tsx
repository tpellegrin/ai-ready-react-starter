import { useEffect, useRef } from 'react';

import { appConfig } from 'config';

type Props = { children: string };

/**
 * Names the document after the page: "Invoices · Product" in the browser
 * tab, the history and bookmarks, and read out by screen readers. Shows
 * nothing itself. PageHeader includes it; a page with another kind of
 * heading adds its own. Pages without one get the product's name.
 */
export const PageTitle = ({ children }: Props) => {
  const ref = useRef<HTMLSpanElement>(null);
  const title = `${children} · ${appConfig.appName}`;

  useEffect(() => {
    // A page that is still fading out must not rename the next one, e.g.
    // because its record arrives late.
    if (ref.current?.closest('[inert]')) return;
    document.title = title;
  }, [title]);

  return <span ref={ref} hidden data-document-title={title} />;
};
