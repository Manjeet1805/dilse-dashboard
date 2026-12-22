import RangeFilter from '@/components/RangeFilter';
import { Empty, LoadError } from '@/components/Empty';
import { getFunnel } from '@/lib/data';
import { duration, int, pct } from '@/lib/format';
import { resolveRange } from '@/lib/range';
import { GROUP_LABEL, STAGES } from '@/lib/steps';

type SP = Promise<{ range?: string; from?: string; to?: string }>;

export default async function Funnel({ searchParams }: { searchParams: SP }) {
  const r = resolveRange(await searchParams);
  let rows;
  try { rows = await getFunnel(r.from, r.to); } catch (e) { return (<><Head r={r} /><LoadError error={e} /></>); }

  const by = new Map(rows.map((x) => [x.stage, x]));
  const top = Math.max(by.get('page_view')?.sessions ?? 0, by.get('quiz_start')?.sessions ?? 0);
  if (!top) return (<><Head r={r} /><section className="panel"><Empty title="No quiz visits in this period yet.">Numbers appear once the quiz tracking is live and people open the quiz.</Empty></section></>);

  // Main path = steps every customer sees. Drops are measured between consecutive main steps.
  const items = STAGES
    .map((s) => ({ ...s, n: by.get(s.stage)?.sessions ?? 0, sec: by.get(s.stage)?.median_sec ?? null }))
    .filter((s) => s.always || s.n > 0);
  let prevN: number | null = null;
  const withDrop = items.map((s) => {
    if (!s.always) return { ...s, prev: null as number | null, lost: 0, lostShare: 0 };
    const prev = prevN; prevN = s.n;
    const lost = prev != null ? Math.max(0, prev - s.n) : 0;
    return { ...s, prev, lost, lostShare: prev ? lost / prev : 0 };
  });
  const worst = withDrop
    .filter((s) => s.always && s.prev != null && s.stage !== 'quiz_start' && s.lost > 0)
    .sort((a, b) => b.lost - a.lost)[0]?.stage;

  const starters = by.get('quiz_start')?.sessions ?? 0;
  const sent = by.get('quiz_submit')?.sessions ?? 0;
  const bought = by.get('purchase')?.sessions ?? 0;
  const worstRow = withDrop.find((s) => s.stage === worst);

  let lastGroup = '';
  return (
    <>
      <Head r={r} />
      <section className="panel" aria-labelledby="h-stairs">
        <div className="panel-head">
          <div>
            <h2 id="h-stairs">How far people get</h2>
            <p className="sub">
              {int(starters)} started the quiz, {int(sent)} sent it ({pct(sent / (starters || 1))}), {int(bought)} bought.
              {worstRow ? ` Most people leave at “${worstRow.label}”: ${int(worstRow.lost)} left there.` : ''}
            </p>
          </div>
          <ul className="legend" style={{ margin: 0 }}>
            <li><span className="key" style={{ background: 'var(--seq-strong)' }} />Reached this step</li>
            <li><span className="key" style={{ background: 'repeating-linear-gradient(135deg, color-mix(in srgb, var(--critical) 35%, transparent) 0 3px, transparent 3px 6px)' }} />Left at this step</li>
            <li><span className="key" style={{ background: 'var(--axis)' }} />Only for some occasions</li>
          </ul>
        </div>

        <ol className="stairs">
          {withDrop.flatMap((s) => {
            const out = [];
            if (s.group !== lastGroup) { lastGroup = s.group; out.push(<li key={'g' + s.group} className="group" aria-hidden>{GROUP_LABEL[s.group]}</li>); }
            const w = (s.n / top) * 100, pw = s.prev != null ? (s.prev / top) * 100 : w;
            const isWorst = s.stage === worst;
            out.push(
              <li key={s.stage} className={'stair' + (s.always ? '' : ' optional')} tabIndex={0}
                aria-label={`${s.label}: ${s.n} people${s.always && s.prev != null ? `, ${s.lost} left here` : ''}`}>
                <div className="name">
                  {s.label}
                  <small>
                    {!s.always ? 'Only shown for some occasions' : s.sec != null ? `About ${duration(s.sec)} on this question` : '\u00a0'}
                  </small>
                </div>
                <div className="track" aria-hidden>
                  {s.always && pw > w && <span className="lost" style={{ left: `${w}%`, width: `${pw - w}%` }} />}
                  <span className="fill" style={{ width: `${w}%` }} />
                </div>
                <div className="nums">
                  <b>{int(s.n)}</b> <span className="muted small">{pct(s.n / top)}</span>
                  {s.always && s.prev != null && s.lost > 0 && (
                    <span className={'drop' + (isWorst ? ' worst' : '')}>
                      {isWorst && (
                        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d="M6 1 11 10H1Z" fill="var(--critical)" /><rect x="5.4" y="4" width="1.2" height="3.4" fill="#fff" /><rect x="5.4" y="8" width="1.2" height="1.2" fill="#fff" /></svg>
                      )}
                      −{int(s.lost)} ({pct(s.lostShare, 0)}){isWorst ? ' biggest drop' : ''}
                    </span>
                  )}
                </div>
              </li>,
            );
            return out;
          })}
        </ol>

        <details className="table-view">
          <summary>Show as table</summary>
          <div className="table-scroll">
            <table className="data">
              <thead><tr><th>Step</th><th className="r">People</th><th className="r">Share</th><th className="r">Left here</th><th className="r">Time on step</th></tr></thead>
              <tbody>
                {withDrop.map((s) => (
                  <tr key={s.stage}>
                    <td>{s.label}{s.always ? '' : ' (some occasions)'}</td>
                    <td className="r">{int(s.n)}</td>
                    <td className="r">{pct(s.n / top)}</td>
                    <td className="r">{s.always && s.prev != null ? `${int(s.lost)} (${pct(s.lostShare, 0)})` : '–'}</td>
                    <td className="r">{duration(s.sec)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
    </>
  );
}

function Head({ r }: { r: ReturnType<typeof resolveRange> }) {
  return (
    <>
      <div className="head">
        <div>
          <h1>Quiz funnel</h1>
          <p>Every step of the quiz, from opening the page to buying the song. Each person is counted once per visit.</p>
        </div>
      </div>
      <RangeFilter active={r.key} from={r.from} to={r.to} note={r.label} />
    </>
  );
}
