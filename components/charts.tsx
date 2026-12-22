'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { fmtDay } from '@/lib/range';
import { int, usd } from '@/lib/format';

type Fmt = 'usd' | 'int';
const fmt = (f: Fmt, v: number, compact = false) => (f === 'usd' ? usd(v, compact) : int(v));

/** Round axis maximum and 3-5 clean ticks. */
function niceTicks(max: number): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const top = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += step) out.push(+v.toFixed(6));
  return out;
}

/** Which x labels to print so they never collide: about one per 70px. */
function labelEvery(n: number, width: number) {
  return Math.max(1, Math.ceil(n / Math.max(2, Math.floor(width / 70))));
}

const H = 240, M = { t: 14, r: 12, b: 28, l: 56 };

/** Draw at the container's real pixel width, so text stays 12px at any screen size. */
function useWidth(initial = 760) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

// ---------------------------------------------------------------------------
// Column chart: one value per day. Bars <= 24px, 4px rounded tops, 2px gaps, per-bar tooltip.
// ---------------------------------------------------------------------------
export function ColumnChart({ data, format, label, color = 'var(--series-1)' }: {
  data: { day: string; value: number }[]; format: Fmt; label: string; color?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [box, W] = useWidth();
  const ticks = niceTicks(Math.max(...data.map((d) => d.value), 0));
  const top = ticks[ticks.length - 1];
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  const band = iw / Math.max(1, data.length);
  const bw = Math.max(2, Math.min(24, band - 2));
  const y = (v: number) => M.t + ih - (v / top) * ih;
  const every = labelEvery(data.length, iw);
  const h = hover != null ? data[hover] : null;

  return (
    <div className="chart" ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={`${label} per day`}>
        {ticks.map((t) => (
          <g key={t}>
            <line className={t === 0 ? 'baseline' : 'gridline'} x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} />
            <text className="tick" x={M.l - 8} y={y(t) + 4} textAnchor="end">{fmt(format, t, true)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = M.l + i * band + (band - bw) / 2;
          const bh = Math.max(0, M.t + ih - y(d.value));
          const r = Math.min(4, bh, bw / 2);
          return (
            <g key={d.day}>
              {bh > 0 && (
                <path className={'bar' + (hover != null && hover !== i ? ' dim' : '')} fill={color}
                  d={`M${x},${M.t + ih} V${M.t + ih - bh + r} Q${x},${M.t + ih - bh} ${x + r},${M.t + ih - bh} H${x + bw - r} Q${x + bw},${M.t + ih - bh} ${x + bw},${M.t + ih - bh + r} V${M.t + ih} Z`} />
              )}
              {i % every === 0 && (
                <text className="tick" x={x + bw / 2} y={H - 8} textAnchor="middle">{fmtDay(d.day)}</text>
              )}
              <rect className="hit" x={M.l + i * band} y={M.t} width={band} height={ih} tabIndex={0}
                aria-label={`${fmtDay(d.day, { weekday: 'short', month: 'short', day: 'numeric' })}: ${fmt(format, d.value)}`}
                onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(i)} onBlur={() => setHover(null)} />
            </g>
          );
        })}
      </svg>
      {h && hover != null && (
        <div className="tip" style={{ left: `${((M.l + hover * band + band / 2) / W) * 100}%`, top: `${(y(h.value) / H) * 100}%` }}>
          <div className="t">{fmtDay(h.day, { weekday: 'short', month: 'short', day: 'numeric' })}</div>
          <div className="row"><span>{label}</span><b>{fmt(format, h.value)}</b></div>
        </div>
      )}
      <TableView rows={data.map((d) => [fmtDay(d.day, { weekday: 'short', month: 'short', day: 'numeric' }), fmt(format, d.value)])} head={['Day', label]} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Line chart: up to 3 series on ONE axis (same unit). 2px lines, crosshair + one tooltip for every series.
// ---------------------------------------------------------------------------
export type Series = { name: string; color: string; values: number[]; dashed?: boolean };

export function LineChart({ days, series, format }: { days: string[]; series: Series[]; format: Fmt }) {
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const [box, W] = useWidth();
  const max = Math.max(0, ...series.flatMap((s) => s.values));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  const iw = W - M.l - M.r - (W < 520 ? 8 : 116), ih = H - M.t - M.b; // room on the right for end labels
  const x = (i: number) => M.l + (days.length <= 1 ? iw / 2 : (i / (days.length - 1)) * iw);
  const y = (v: number) => M.t + ih - (v / top) * ih;
  const every = labelEvery(days.length, iw);

  const paths = useMemo(() => series.map((s) => s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [series, top, days.length, W]);

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const r = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = days.length <= 1 ? 0 : Math.round(((px - M.l) / iw) * (days.length - 1));
    setHover(Math.max(0, Math.min(days.length - 1, i)));
  }

  // End labels: only when they sit well apart, otherwise the legend carries identity.
  const last = days.length - 1;
  const ends = series.map((s) => y(s.values[last] ?? 0));
  const apart = W >= 520 && ends.every((a, i) => ends.every((b, j) => i === j || Math.abs(a - b) > 16));

  return (
    <div className="chart" ref={box}>
      <ul className="legend">
        {series.map((s) => (
          <li key={s.name}><span className="key line" style={{ background: s.color }} />{s.name}</li>
        ))}
      </ul>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={series.map((s) => s.name).join(' and ') + ' per day'}
        onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line className={t === 0 ? 'baseline' : 'gridline'} x1={M.l} x2={M.l + iw} y1={y(t)} y2={y(t)} />
            <text className="tick" x={M.l - 8} y={y(t) + 4} textAnchor="end">{fmt(format, t, true)}</text>
          </g>
        ))}
        {days.map((d, i) => i % every === 0 && (
          <text key={d} className="tick" x={x(i)} y={H - 8} textAnchor="middle">{fmtDay(d)}</text>
        ))}
        {hover != null && <line className="xhair" x1={x(hover)} x2={x(hover)} y1={M.t} y2={M.t + ih} />}
        {series.map((s, k) => (
          <path key={s.name} d={paths[k]} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round"
            strokeDasharray={s.dashed ? '6 4' : undefined} />
        ))}
        {series.map((s) => {
          const i = hover ?? last;
          if (i < 0) return null;
          return <circle key={s.name} cx={x(i)} cy={y(s.values[i] ?? 0)} r={4} fill={s.color} stroke="var(--surface)" strokeWidth={2} />;
        })}
        {apart && hover == null && last >= 0 && series.map((s) => (
          <text key={s.name} className="endlabel" x={x(last) + 10} y={y(s.values[last] ?? 0) + 4}>{s.name} {fmt(format, s.values[last] ?? 0, true)}</text>
        ))}
        {days.map((d, i) => (
          <rect key={d} className="hit" x={x(i) - iw / Math.max(1, days.length) / 2} y={M.t} width={iw / Math.max(1, days.length)} height={ih}
            tabIndex={0} aria-label={`${fmtDay(d)}: ${series.map((s) => `${s.name} ${fmt(format, s.values[i] ?? 0)}`).join(', ')}`}
            onFocus={() => setHover(i)} onBlur={() => setHover(null)} />
        ))}
      </svg>
      {hover != null && (
        <div className="tip" style={{ left: `${(x(hover) / W) * 100}%`, top: `${(M.t / H) * 100}%`, transform: 'translate(-50%, 0)' }}>
          <div className="t">{fmtDay(days[hover], { weekday: 'short', month: 'short', day: 'numeric' })}</div>
          {series.map((s) => (
            <div className="row" key={s.name}><span><i className="k" style={{ background: s.color }} />{s.name}</span><b>{fmt(format, s.values[hover] ?? 0)}</b></div>
          ))}
        </div>
      )}
      <TableView head={['Day', ...series.map((s) => s.name)]}
        rows={days.map((d, i) => [fmtDay(d, { weekday: 'short', month: 'short', day: 'numeric' }), ...series.map((s) => fmt(format, s.values[i] ?? 0))])} />
    </div>
  );
}

function TableView({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <details className="table-view">
      <summary>Show as table</summary>
      <div className="table-scroll">
        <table className="data">
          <thead><tr>{head.map((h, i) => <th key={h} className={i ? 'r' : ''}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i} className={i ? 'r' : ''}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}
