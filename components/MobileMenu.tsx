'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { LINKS, tabIndex } from './Nav';
import ThemeToggle from './ThemeToggle';

/** Phone menu: the burger turns into a cross, the sheet opens as a circle from the button, links rise in one after another. */
export default function MobileMenu({ email }: { email?: string | null }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const sp = useSearchParams();
  const btnRef = useRef<HTMLButtonElement>(null);
  const firstLink = useRef<HTMLAnchorElement>(null);

  const keep = new URLSearchParams();
  for (const k of ['range', 'from', 'to']) { const v = sp.get(k); if (v) keep.set(k, v); }
  const qs = keep.toString() ? '?' + keep.toString() : '';

  useEffect(() => setOpen(false), [path]);

  useEffect(() => {
    document.documentElement.classList.toggle('menu-open', open);
    if (!open) return;
    const t = window.setTimeout(() => firstLink.current?.focus({ preventScroll: true }), 220);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btnRef.current?.focus(); } };
    window.addEventListener('keydown', onKey);
    return () => { window.clearTimeout(t); window.removeEventListener('keydown', onKey); };
  }, [open]);

  function go(i: number) {
    const from = tabIndex(path);
    try { sessionStorage.setItem('dash-swipe', i > from ? 'right' : i < from ? 'left' : ''); } catch {}
    setOpen(false);
  }

  return (
    <>
      <button ref={btnRef} type="button" className={'burger' + (open ? ' open' : '')} aria-expanded={open} aria-controls="mobile-menu"
        aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen((o) => !o)}>
        <span /><span /><span />
      </button>
      <div className={'mm-backdrop' + (open ? ' open' : '')} onClick={() => setOpen(false)} aria-hidden />
      <div id="mobile-menu" className={'mm' + (open ? ' open' : '')} aria-hidden={!open} inert={!open}>
        <nav aria-label="Sections">
          {LINKS.map((l, i) => (
            <Link key={l.href} href={l.href + qs} ref={i === 0 ? firstLink : undefined} style={{ ['--i' as string]: i }}
              aria-current={path === l.href ? 'page' : undefined} onClick={() => go(i)}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="mm-foot" style={{ ['--i' as string]: LINKS.length }}>
          <ThemeToggle />
          <span className="mm-mail">{email}</span>
          <form action="/auth/signout" method="post"><button className="linkbtn">Sign out</button></form>
        </div>
      </div>
    </>
  );
}
