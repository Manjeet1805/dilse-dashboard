'use client';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { PRESETS } from '@/lib/range';

export default function RangeFilter({ active, from, to, note }: { active: string; from: string; to: string; note?: string }) {
  const path = usePathname();
  const sp = useSearchParams();
  const router = useRouter();

  const href = (key: string) => {
    const p = new URLSearchParams(sp.toString());
    p.set('range', key); p.delete('from'); p.delete('to');
    return `${path}?${p.toString()}`;
  };
  function onCustom(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const p = new URLSearchParams(sp.toString());
    p.set('range', 'custom'); p.set('from', String(f.get('from'))); p.set('to', String(f.get('to')));
    router.push(`${path}?${p.toString()}`);
  }

  return (
    <div className="filters">
      <div className="seg" role="group" aria-label="Date range">
        {PRESETS.map((p) => (
          <Link key={p.key} href={href(p.key)} aria-current={active === p.key ? 'true' : undefined} scroll={false}>{p.label}</Link>
        ))}
      </div>
      <form className="custom" onSubmit={onCustom}>
        <label className="sr-only" htmlFor="rf-from">From</label>
        <input id="rf-from" type="date" name="from" defaultValue={from} max={to} required />
        <span aria-hidden>to</span>
        <label className="sr-only" htmlFor="rf-to">To</label>
        <input id="rf-to" type="date" name="to" defaultValue={to} required />
        <button className="btn">Apply</button>
      </form>
      {note ? <span className="range-note">{note}</span> : null}
    </div>
  );
}
