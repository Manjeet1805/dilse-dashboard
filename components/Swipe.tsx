'use client';
import { useLayoutEffect, useState } from 'react';

/** Slides the page in from the side of the tab that was clicked. */
export default function Swipe({ children }: { children: React.ReactNode }) {
  const [dir, setDir] = useState<string>('');
  useLayoutEffect(() => {
    try {
      setDir(sessionStorage.getItem('dash-swipe') || '');
      sessionStorage.removeItem('dash-swipe');
    } catch {}
  }, []);
  return <div className="swipe" data-dir={dir || undefined}>{children}</div>;
}
