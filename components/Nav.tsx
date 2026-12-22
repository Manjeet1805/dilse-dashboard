'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Overview' },
  { href: '/funnel', label: 'Quiz funnel' },
  { href: '/breakdown', label: 'What sells' },
  { href: '/songs', label: 'Songs' },
  { href: '/spend', label: 'Ad spend' },
];

export default function Nav() {
  const path = usePathname();
  const sp = useSearchParams();
  const keep = new URLSearchParams();
  for (const k of ['range', 'from', 'to']) { const v = sp.get(k); if (v) keep.set(k, v); }
  const qs = keep.toString() ? '?' + keep.toString() : '';
  return (
    <nav className="nav" aria-label="Sections">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href + qs} aria-current={path === l.href ? 'page' : undefined}>{l.label}</Link>
      ))}
    </nav>
  );
}
