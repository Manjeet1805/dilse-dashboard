// Date ranges are whole days in the shop time zone (British Columbia), like Shopify's own reports.
export const SHOP_TZ = 'America/Vancouver';

export type RangeKey = 'today' | 'yesterday' | '7d' | '30d' | '90d' | 'mtd' | 'custom';

export const PRESETS: { key: Exclude<RangeKey, 'custom'>; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: '90d', label: 'Last 90 days' },
  { key: 'mtd', label: 'This month' },
];

export type Range = { key: RangeKey; from: string; to: string; label: string; days: number };

/** Today's date (YYYY-MM-DD) in the shop time zone. */
export function shopToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: SHOP_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 86400000) + 1;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function resolveRange(params: { range?: string; from?: string; to?: string }): Range {
  const today = shopToday();
  const key = (params.range || '7d') as RangeKey;
  let from = today, to = today;
  switch (key) {
    case 'today': break;
    case 'yesterday': from = to = addDays(today, -1); break;
    case '30d': from = addDays(today, -29); break;
    case '90d': from = addDays(today, -89); break;
    case 'mtd': from = today.slice(0, 8) + '01'; break;
    case 'custom':
      if (params.from && params.to && ISO.test(params.from) && ISO.test(params.to) && params.from <= params.to) {
        from = params.from; to = params.to > today ? today : params.to;
        return { key, from, to, label: `${fmtDay(from)} – ${fmtDay(to)}`, days: daysBetween(from, to) };
      }
      from = addDays(today, -6);
      return { key: '7d', from, to, label: 'Last 7 days', days: 7 };
    default: from = addDays(today, -6);
  }
  const label = PRESETS.find((p) => p.key === key)?.label ?? 'Last 7 days';
  return { key: PRESETS.some((p) => p.key === key) ? key : '7d', from, to, label, days: daysBetween(from, to) };
}

/** The same number of days right before the range, for "vs previous period". */
export function previousRange(r: Range): { from: string; to: string } {
  return { from: addDays(r.from, -r.days), to: addDays(r.from, -1) };
}

export function fmtDay(iso: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }): string {
  return new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
}
