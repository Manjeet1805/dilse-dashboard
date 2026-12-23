'use client';
import { useEffect, useState } from 'react';

type Theme = 'light' | 'dark';

function current(): Theme {
  const set = document.documentElement.dataset.theme as Theme | undefined;
  if (set === 'light' || set === 'dark') return set;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Light / dark switch. The choice is kept in this browser; the first visit follows the device setting. */
export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);
  useEffect(() => setTheme(current()), []);

  function choose(t: Theme) {
    const root = document.documentElement;
    root.classList.add('theme-anim');
    root.dataset.theme = t;
    try { localStorage.setItem('dash-theme', t); } catch {}
    setTheme(t);
    window.setTimeout(() => root.classList.remove('theme-anim'), 300);
  }

  return (
    <div className="theme-switch" role="group" aria-label="Color theme">
      <button type="button" aria-pressed={theme === 'light'} onClick={() => choose('light')} title="Light mode">
        <span className="sr-only">Light mode</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      </button>
      <button type="button" aria-pressed={theme === 'dark'} onClick={() => choose('dark')} title="Dark mode">
        <span className="sr-only">Dark mode</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />
        </svg>
      </button>
    </div>
  );
}
