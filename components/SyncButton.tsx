'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function SyncButton({ days = 7, label = 'Sync orders now' }: { days?: number; label?: string }) {
  const [state, setState] = useState<'idle' | 'busy' | string>('idle');
  const router = useRouter();
  async function run() {
    setState('busy');
    const res = await fetch(`/api/sync?days=${days}`, { method: 'POST' });
    const j = await res.json().catch(() => ({}));
    setState(res.ok ? `Synced ${j.saved ?? 0} orders` : j.error ?? 'Sync failed');
    if (res.ok) router.refresh();
  }
  return (
    <span style={{ display: 'inline-flex', gap: 10, alignItems: 'center' }}>
      <button className="btn" onClick={run} disabled={state === 'busy'}>{state === 'busy' ? 'Syncing…' : label}</button>
      {state !== 'idle' && state !== 'busy' && <span className="note" role="status">{state}</span>}
    </span>
  );
}
