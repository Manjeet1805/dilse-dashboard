import SongSearch from '@/components/SongSearch';
import RangeFilter from '@/components/RangeFilter';
import { Kpi } from '@/components/Kpi';
import { ColumnChart } from '@/components/charts';
import { Empty, LoadError } from '@/components/Empty';
import { getSongErrors, getSongsDaily, sum } from '@/lib/data';
import { duration, int, pct } from '@/lib/format';
import { resolveRange } from '@/lib/range';

type SP = Promise<{ range?: string; from?: string; to?: string }>;

export default async function Songs({ searchParams }: { searchParams: SP }) {
  const r = resolveRange(await searchParams);
  let days, errors;
  try { [days, errors] = await Promise.all([getSongsDaily(r.from, r.to), getSongErrors(r.from, r.to)]); }
  catch (e) { return (<><Head r={r} /><LoadError error={e} /></>); }

  const created = sum(days, 'created'), ready = sum(days, 'ready'), failed = sum(days, 'failed');
  const waits = days.filter((d) => d.median_ready_sec != null).map((d) => d.median_ready_sec as number).sort((a, b) => a - b);
  const medWait = waits.length ? waits[Math.floor(waits.length / 2)] : null;
  const failRate = created ? failed / created : null;

  return (
    <>
      <Head r={r} />
      <section className="kpis" aria-label="Song numbers" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <Kpi label="Songs made" value={int(created)} />
        <Kpi label="Previews ready" value={int(ready)} />
        <Kpi label="Failed" value={`${int(failed)}${failRate != null ? ` (${pct(failRate)})` : ''}`} />
        <Kpi label="Typical wait for the preview" value={duration(medWait)} />
      </section>

      <section className="panel" aria-labelledby="h-find">
        <h2 id="h-find">Find a customer’s song</h2>
        <p className="sub">Search by the email the buyer used in the quiz. You can download the song, open the lyrics card, or send the song email again.</p>
        <SongSearch />
      </section>

      <section className="panel" aria-labelledby="h-made">
        <h2 id="h-made">Songs made per day</h2>
        <p className="sub">Every quiz that was sent starts a song. Team songs for ads are not counted.</p>
        <ColumnChart format="int" label="Songs" data={days.map((d) => ({ day: d.day, value: d.created }))} />
      </section>

      <section className="panel" aria-labelledby="h-err">
        <h2 id="h-err">Why songs failed</h2>
        <p className="sub">These customers saw “Something went wrong”. The most common reason is listed first.</p>
        {errors.length === 0 ? (
          <Empty title="No failed songs in this period." />
        ) : (
          <div className="table-scroll">
            <table className="data">
              <thead><tr><th>Reason</th><th className="r">Songs</th><th className="r">Last time</th></tr></thead>
              <tbody>
                {errors.map((e) => (
                  <tr key={e.reason}>
                    <td>
                      <span className="status"><i style={{ background: 'var(--critical)' }} aria-hidden />{e.reason}</span>
                    </td>
                    <td className="r">{int(e.songs)}</td>
                    <td className="r">{new Date(e.last_seen).toLocaleString('en-US', { timeZone: 'America/Vancouver', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function Head({ r }: { r: ReturnType<typeof resolveRange> }) {
  return (
    <>
      <div className="head">
        <div>
          <h1>Songs</h1>
          <p>How the song engine is doing: how many songs it made, how long people wait, and what went wrong.</p>
        </div>
      </div>
      <RangeFilter active={r.key} from={r.from} to={r.to} note={r.label} />
    </>
  );
}
