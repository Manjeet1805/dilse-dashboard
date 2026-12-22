import { pct } from '@/lib/format';

/** Stat tile: label, value, change vs previous period, optional 12-point trend. */
export function Kpi({ label, value, change, upIsGood = true, prevLabel, trend, hero }: {
  label: string; value: string; change?: number | null; upIsGood?: boolean | null; prevLabel?: string; trend?: number[]; hero?: boolean;
}) {
  const dir = change == null || Math.abs(change) < 0.005 ? 0 : change > 0 ? 1 : -1;
  const good = dir === 0 || upIsGood == null ? null : (dir > 0) === upIsGood;
  return (
    <div className={'kpi' + (hero ? ' hero' : '')}>
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {prevLabel && (
        <div className="delta">
          {change == null ? <span>No data to compare</span> : (
            <>
              <b className={good == null ? '' : good ? 'up' : 'down'}>
                <span aria-hidden>{dir > 0 ? '▲' : dir < 0 ? '▼' : '■'}</span> {dir === 0 ? 'Same' : (change > 0 ? '+' : '') + pct(change)}
              </b>
              <span>{prevLabel}</span>
            </>
          )}
        </div>
      )}
      {trend && trend.length > 1 && <Sparkline values={trend} />}
    </div>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const w = 120, h = 28, max = Math.max(...values, 1);
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${(h - 2 - (v / max) * (h - 4)).toFixed(1)}`);
  return (
    <svg className="spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <polyline points={pts.join(' ')} fill="none" stroke="var(--ink-3)" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={w} cy={pts[pts.length - 1].split(',')[1]} r={3} fill="var(--series-1)" />
    </svg>
  );
}
