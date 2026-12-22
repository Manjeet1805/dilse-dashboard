import Link from 'next/link';
import RangeFilter from '@/components/RangeFilter';
import { Kpi } from '@/components/Kpi';
import { ColumnChart, LineChart } from '@/components/charts';
import { LoadError } from '@/components/Empty';
import SyncButton from '@/components/SyncButton';
import { getDaily, getFunnel, sum } from '@/lib/data';
import { delta, int, pct, ratio, usd } from '@/lib/format';
import { previousRange, resolveRange } from '@/lib/range';

type SP = Promise<{ range?: string; from?: string; to?: string }>;

const KEY_STAGES = [
  { stage: 'quiz_start', label: 'Started the quiz' },
  { stage: 'quiz_submit', label: 'Sent the quiz' },
  { stage: 'preview_play', label: 'Played the preview' },
  { stage: 'checkout_start', label: 'Went to checkout' },
  { stage: 'purchase', label: 'Bought the song' },
];

export default async function Overview({ searchParams }: { searchParams: SP }) {
  const r = resolveRange(await searchParams);
  const prev = previousRange(r);
  const prevLabel = `vs previous ${r.days === 1 ? 'day' : r.days + ' days'}`;

  let daily, before, funnel;
  try {
    [daily, before, funnel] = await Promise.all([getDaily(r.from, r.to), getDaily(prev.from, prev.to), getFunnel(r.from, r.to)]);
  } catch (e) {
    return (<><Header r={r} /><LoadError error={e} /></>);
  }

  const revenue = sum(daily, 'revenue'), purchases = sum(daily, 'purchases'), starts = sum(daily, 'starts'), spend = sum(daily, 'spend');
  const pRevenue = sum(before, 'revenue'), pPurchases = sum(before, 'purchases'), pStarts = sum(before, 'starts'), pSpend = sum(before, 'spend');
  const buyRate = ratio(purchases, starts), pBuyRate = ratio(pPurchases, pStarts);
  const cpp = purchases ? spend / purchases : null, pCpp = pPurchases ? pSpend / pPurchases : null;
  const roas = spend ? revenue / spend : null;
  const trend = daily.slice(-12).map((d) => d.revenue);

  const byStage = new Map(funnel.map((f) => [f.stage, f.sessions]));
  const base = byStage.get('quiz_start') ?? 0;

  return (
    <>
      <Header r={r} />
      <section className="kpis" aria-label="Key numbers">
        <Kpi hero label="Revenue" value={usd(revenue)} change={delta(revenue, pRevenue)} prevLabel={prevLabel} trend={r.days > 1 ? trend : undefined} />
        <Kpi label="Purchases" value={int(purchases)} change={delta(purchases, pPurchases)} prevLabel={prevLabel} />
        <Kpi label="Buy rate of quiz starters" value={pct(buyRate)}
          change={buyRate != null && pBuyRate ? (buyRate - pBuyRate) / pBuyRate : null} prevLabel={prevLabel} />
        <Kpi label="Ad spend" value={usd(spend)} change={delta(spend, pSpend)} upIsGood={null} prevLabel={prevLabel} />
        <Kpi label="Cost per purchase" value={cpp == null ? '–' : usd(cpp)}
          change={cpp != null && pCpp ? (cpp - pCpp) / pCpp : null} upIsGood={false}
          prevLabel={roas == null ? prevLabel : `ROAS ${roas.toFixed(2)}×`} />
      </section>

      <section className="panel" aria-labelledby="h-rev">
        <h2 id="h-rev">Revenue and ad spend per day</h2>
        <p className="sub">Revenue after refunds. Ad spend is what you entered under Ad spend.</p>
        <LineChart format="usd" days={daily.map((d) => d.day)} series={[
          { name: 'Revenue', color: 'var(--series-1)', values: daily.map((d) => d.revenue) },
          { name: 'Ad spend', color: 'var(--series-2)', values: daily.map((d) => d.spend) },
        ]} />
      </section>

      <div className="grid">
        <section className="panel" aria-labelledby="h-pur">
          <h2 id="h-pur">Purchases per day</h2>
          <p className="sub">{int(purchases)} songs sold in this period.</p>
          <ColumnChart format="int" label="Purchases" data={daily.map((d) => ({ day: d.day, value: d.purchases }))} />
        </section>

        <section className="panel" aria-labelledby="h-fun">
          <div className="panel-head">
            <div>
              <h2 id="h-fun">From quiz to purchase</h2>
              <p className="sub">Share of people who started the quiz.</p>
            </div>
            <Link className="btn" href={`/funnel?range=${r.key}${r.key === 'custom' ? `&from=${r.from}&to=${r.to}` : ''}`}>Every question</Link>
          </div>
          {base === 0 ? (
            <p className="muted">No quiz visits in this period yet. Numbers appear here once the quiz tracking is live.</p>
          ) : (
            <ul className="ranked">
              {KEY_STAGES.map((s) => {
                const n = byStage.get(s.stage) ?? 0;
                return (
                  <li key={s.stage}>
                    <span className="lbl">{s.label}</span>
                    <span className="track"><span className="fill" style={{ width: `${(n / base) * 100}%`, background: 'var(--seq-strong)' }} /></span>
                    <span className="val"><b>{int(n)}</b> <small>{pct(n / base)}</small></span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function Header({ r }: { r: ReturnType<typeof resolveRange> }) {
  return (
    <>
      <div className="head">
        <div>
          <h1>Overview</h1>
          <p>Sales, ad spend and quiz results. Days follow the shop’s time zone (Vancouver).</p>
        </div>
        <SyncButton />
      </div>
      <RangeFilter active={r.key} from={r.from} to={r.to} note={r.label} />
    </>
  );
}
