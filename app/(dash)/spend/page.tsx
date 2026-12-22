import RangeFilter from '@/components/RangeFilter';
import { LoadError } from '@/components/Empty';
import { getSpendDays, sum } from '@/lib/data';
import { supabaseServer } from '@/lib/supabase/server';
import { usd } from '@/lib/format';
import { fmtDay, resolveRange, shopToday } from '@/lib/range';
import { deleteDefault, resetDay, saveDay, saveDefault } from './actions';

type SP = Promise<{ range?: string; from?: string; to?: string; msg?: string }>;

export default async function Spend({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const r = resolveRange({ ...sp, range: sp.range ?? '30d' });
  const qs = new URLSearchParams({ range: r.key, ...(r.key === 'custom' ? { from: r.from, to: r.to } : {}) }).toString();

  let days, defaults;
  try {
    const db = await supabaseServer();
    const [d, def] = await Promise.all([
      getSpendDays(r.from, r.to),
      db.from('ad_spend_defaults').select('id, valid_from, amount_usd, created_by, created_at').order('valid_from', { ascending: false }),
    ]);
    if (def.error) throw new Error(def.error.message);
    days = d; defaults = def.data ?? [];
  } catch (e) {
    return (<><Head r={r} /><LoadError error={e} /></>);
  }

  const today = shopToday();
  const current = defaults.find((d) => d.valid_from <= today);
  const total = sum(days, 'amount_usd');
  const corrected = days.filter((d) => d.kind === 'override').length;

  return (
    <>
      <Head r={r} />
      {sp.msg && <div className="flash" role="status">{sp.msg}</div>}

      <div className="grid thirds">
        <section className="panel" aria-labelledby="h-days">
          <div className="panel-head">
            <div>
              <h2 id="h-days">Spend per day</h2>
              <p className="sub">{usd(total)} in this period{corrected ? `, ${corrected} day${corrected > 1 ? 's' : ''} corrected by hand` : ''}. Change a day when the real amount from Meta was different.</p>
            </div>
          </div>
          <div className="table-scroll">
            <table className="data">
              <thead><tr><th>Day</th><th className="r">Amount</th><th>Source</th><th className="r">Correct this day</th></tr></thead>
              <tbody>
                {[...days].reverse().map((d) => (
                  <tr key={d.day}>
                    <td>{fmtDay(d.day, { weekday: 'short', month: 'short', day: 'numeric' })}</td>
                    <td className="r">{usd(d.amount_usd)}</td>
                    <td>
                      {d.kind === 'override' ? <span className="pill set">Corrected</span>
                        : d.kind === 'default' ? <span className="pill">Daily amount</span>
                        : <span className="pill">Not set</span>}
                    </td>
                    <td className="r">
                      <form action={saveDay} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                        <input type="hidden" name="day" value={d.day} />
                        <input type="hidden" name="qs" value={qs} />
                        <label className="sr-only" htmlFor={'a' + d.day}>Amount for {d.day} in USD</label>
                        <input id={'a' + d.day} name="amount" inputMode="decimal" placeholder={String(d.amount_usd)}
                          style={{ width: 86, textAlign: 'right', border: '1px solid var(--line)', borderRadius: 7, padding: '4px 8px', background: 'var(--surface)' }} />
                        <button className="btn" style={{ padding: '4px 10px' }}>Save</button>
                      </form>
                      {d.kind === 'override' && (
                        <form action={resetDay} style={{ display: 'inline' }}>
                          <input type="hidden" name="day" value={d.day} />
                          <input type="hidden" name="qs" value={qs} />
                          <button className="linkbtn" style={{ marginLeft: 10 }}>Reset</button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel" aria-labelledby="h-def">
          <h2 id="h-def">Daily amount</h2>
          <p className="sub">
            {current ? <>Right now every day counts as <b>{usd(Number(current.amount_usd))}</b>.</> : 'No daily amount yet. Set one so every day gets it automatically.'}
          </p>
          <form action={saveDefault} className="form-row" style={{ marginBottom: 18 }}>
            <input type="hidden" name="qs" value={qs} />
            <div className="field">
              <label htmlFor="amt">Per day (USD)</label>
              <input id="amt" name="amount" inputMode="decimal" required placeholder="50" style={{ width: 110 }} />
            </div>
            <div className="field">
              <label htmlFor="vf">From</label>
              <input id="vf" name="valid_from" type="date" required defaultValue={today} />
            </div>
            <button className="btn primary">Set daily amount</button>
          </form>
          <p className="note">A new amount only applies from its start date. Earlier days keep the amount that was set then.</p>

          {defaults.length > 0 && (
            <table className="data" style={{ marginTop: 10 }}>
              <thead><tr><th>From</th><th className="r">Per day</th><th /></tr></thead>
              <tbody>
                {defaults.map((d) => (
                  <tr key={d.id}>
                    <td>{fmtDay(d.valid_from, { month: 'short', day: 'numeric', year: 'numeric' })}<div className="note">{d.created_by}</div></td>
                    <td className="r">{usd(Number(d.amount_usd))}</td>
                    <td className="r">
                      <form action={deleteDefault}>
                        <input type="hidden" name="id" value={d.id} />
                        <input type="hidden" name="qs" value={qs} />
                        <button className="linkbtn">Remove</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </>
  );
}

function Head({ r }: { r: ReturnType<typeof resolveRange> }) {
  return (
    <>
      <div className="head">
        <div>
          <h1>Ad spend</h1>
          <p>Meta ad spend in USD. It feeds cost per purchase and ROAS on the overview.</p>
        </div>
      </div>
      <RangeFilter active={r.key} from={r.from} to={r.to} note={r.label} />
    </>
  );
}
