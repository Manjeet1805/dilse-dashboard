'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useLayoutEffect, useRef, useState } from 'react';

export const LINKS = [
  { href: '/', label: 'Overview' },
  { href: '/funnel', label: 'Quiz funnel' },
  { href: '/breakdown', label: 'What sells' },
  { href: '/songs', label: 'Songs' },
  { href: '/spend', label: 'Ad spend' },
];

export const tabIndex = (path: string) => Math.max(0, LINKS.findIndex((l) => l.href === path));

/** Section tabs with a highlight that slides to the clicked tab right away, before the page has loaded. */
export default function Nav() {
  const path = usePathname();
  const sp = useSearchParams();
  const navRef = useRef<HTMLElement>(null);
  const [target, setTarget] = useState(tabIndex(path));
  const [box, setBox] = useState<{ x: number; w: number } | null>(null);

  const keep = new URLSearchParams();
  for (const k of ['range', 'from', 'to']) { const v = sp.get(k); if (v) keep.set(k, v); }
  const qs = keep.toString() ? '?' + keep.toString() : '';

  useLayoutEffect(() => setTarget(tabIndex(path)), [path]);

  useLayoutEffect(() => {
    const measure = () => {
      const a = navRef.current?.querySelectorAll('a')[target] as HTMLElement | undefined;
      if (a) setBox({ x: a.offsetLeft, w: a.offsetWidth });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [target]);

  function onClick(i: number) {
    const from = tabIndex(path);
    try { sessionStorage.setItem('dash-swipe', i > from ? 'right' : i < from ? 'left' : ''); } catch {}
    setTarget(i);
  }

  return (
    <nav ref={navRef} className={'nav' + (box ? ' ready' : '')} aria-label="Sections">
      {box && <span className="indicator" aria-hidden style={{ width: box.w, transform: `translateX(${box.x}px)` }} />}
      {LINKS.map((l, i) => (
        <Link key={l.href} href={l.href + qs} aria-current={path === l.href ? 'page' : undefined} onClick={() => onClick(i)}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
