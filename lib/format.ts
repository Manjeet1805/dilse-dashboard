export function usd(n: number, compact = false): string {
  if (compact && Math.abs(n) >= 10000) {
    return '$' + new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
  }
  const whole = Math.abs(n) >= 1000 || (compact && Number.isInteger(n));
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }).format(n);
}

export function int(n: number): string {
  if (Math.abs(n) >= 10000) return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
  return new Intl.NumberFormat('en-US').format(Math.round(n));
}

export function pct(n: number | null | undefined, digits = 1): string {
  if (n == null || !isFinite(n)) return '–';
  const v = n * 100;
  return v.toFixed(digits === 0 || Math.abs(v) >= 10 ? 0 : digits) + '%';
}

export function ratio(a: number, b: number): number | null {
  return b > 0 ? a / b : null;
}

export function duration(sec: number | null | undefined): string {
  if (sec == null || !isFinite(sec)) return '–';
  if (sec < 60) return `${Math.round(sec)}s`;
  const m = Math.floor(sec / 60), s = Math.round(sec % 60);
  return s ? `${m}m ${s}s` : `${m}m`;
}

/** Change vs. previous period as a signed fraction, or null when there is nothing to compare with. */
export function delta(cur: number, prev: number): number | null {
  if (!prev) return null;
  return (cur - prev) / prev;
}
