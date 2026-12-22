import Link from 'next/link';
import RangeFilter from '@/components/RangeFilter';
import { Empty, LoadError } from '@/components/Empty';
import { getBreakdown } from '@/lib/data';
import { int, pct, usd } from '@/lib/format';
import { resolveRange } from '@/lib/range';
import { DIMENSIONS, DimensionKey } from '@/lib/steps';

type SP = Promise<{ range?: string; from?: string; to?: string; dim?: string }>;
const FEW = 10;

export default async function Breakdown({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const r = resolveRange(sp);
  const dim = (DIMENSIONS.find((d) => d.key === sp.dim)?.key ?? 'recipient') as DimensionKey;
  const dimLabel = DIMENSIONS.find((d) => d.key === dim)!.label;
  const qs = (d: string) => {
    const p = new URLSearchParams({ range: r.key, dim: d });
    if (r.key === 'custom') { p.set('from', r.from); p.set('to', r.to); }
    return '?' + p.toString();
  };

  let rows;
  try { rows = await getBreakdown(dim, r.from, r.to); } catch (e) { return (<><Head r={r} /><LoadError error={e} /></>); }

  const rated = rows.map((x) => ({ ...x, rate: x.submits ? x.purchases / x.submits : 0 }));
  const ranked = [...rated].filter((x) => x.submits > 0).sort((a, b) => (b.submits >= FEW ? 1 : 0) - (a.submits >= FEW ? 1 : 0) || b.rate - a.rate);
  const maxRate = Math.max(...ranked.map((x) => x.rate), 0.0001);
  const isTraffic = dim === 'campaign' || dim === 'device' || dim === 'country';

  return (
    <>
      <Head r={r} />
      <nav className="seg" aria-label="Split by" style={{ marginBottom: 18 }}>
        {DIMENSIONS.map((d) => (
          <Link key={d.key} href={qs(d.key)} aria-current={d.key === dim ? 'true' : undefined} scroll={false}>{d.label}</Link>
        ))}
      </nav>

      <section className="panel" aria-labelledby="h-rank">
        <h2 id="h-rank">Buy rate by {dimLabel.toLowerCase()}</h2>
        <p className="sub">
          Of the people who sent the quiz, how many bought the song. Rows with fewer than {FEW} quizzes are listed last, because a few sales
          can swing their rate a lot.
        </p>
        {ranked.length === 0 ? (
          <Empty title="No quizzes sent in this period yet." />
        ) : (
          <ul className="ranked">
            {ranked.map((x) => (
              <li key={x.value} tabIndex={0} aria-label={`${x.value}: ${pct(x.rate)} buy rate, ${x.purchases} of ${x.submits}`}>
                <span className="lbl" title={x.value}>{x.value}</span>
                <span className="track"><span className="fill" style={{ width: `${(x.rate / maxRate) * 100}%`, opacity: x.submits < FEW ? 0.45 : 1 }} /></span>
                <span className="val"><b>{pct(x.rate)}</b> <small>{int(x.purchases)} of {int(x.submits)}</small></span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel" aria-labelledby="h-tab">
        <h2 id="h-tab">All numbers</h2>
        <p className="sub">{isTraffic ? 'Counted per quiz visit.' : 'Answers as chosen in the quiz.'}</p>
        <div className="table-scroll">
          <table className="data">
            <thead><tr><th>{dimLabel}</th><th className="r">Started quiz</th><th className="r">Sent quiz</th><th className="r">Bought</th><th className="r">Buy rate</th><th className="r">Revenue</th></tr></thead>
            <tbody>
              {rated.map((x) => (
                <tr key={x.value}>
                  <td>{x.value}</td>
                  <td className="r">{int(x.starts)}</td>
                  <td className="r">{int(x.submits)}</td>
                  <td className="r">{int(x.purchases)}</td>
                  <td className="r">{x.submits ? pct(x.rate) : '–'}</td>
                  <td className="r">{usd(x.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function Head({ r }: { r: ReturnType<typeof resolveRange> }) {
  return (
    <>
      <div className="head">
        <div>
          <h1>What sells</h1>
          <p>Which recipients, occasions, styles and ad campaigns turn quizzes into sales. Use it to pick the next ad angle.</p>
        </div>
      </div>
      <RangeFilter active={r.key} from={r.from} to={r.to} note={r.label} />
    </>
  );
}
