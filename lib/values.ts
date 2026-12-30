export const squash = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');

/** Reads "$18.4m", "18,400,000" or 18400000. Returns null when there is no number. */
export function toNumber(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const m = String(v ?? '').replace(/,/g, '').match(/-?\d+(?:\.\d+)?\s*(million|thousand|mm|m|k)?\b/i);
  if (!m) return null;
  const unit = (m[1] ?? '').toLowerCase();
  const n = parseFloat(m[0]);
  return Math.round(n * (unit === 'k' || unit === 'thousand' ? 1e3 : unit ? 1e6 : 1) * 100) / 100;
}
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** US dates only: 03/01/2027, 2027-03-01, March 1, 2027. A date with no year is ignored rather than guessed. */
export function toDate(v: unknown): string | null {
  const s = String(v ?? '');
  const iso = (y: number, m: number, d: number) => (m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null);
  let m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return iso(+m[3], +m[1], +m[2]);
  m = s.match(/([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/);
  if (m) { const i = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()); if (i >= 0) return iso(+m[3], i + 1, +m[2]); }
  return null;
}
export const accountName = (s: string) => squash(s.replace(/\b(inc|incorporated|llc|l\.l\.c|ltd|co|corp|corporation|company|p\.?a)\b\.?/gi, ''));
export const colName = (i: number) => { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
export const colIndex = (s: string) => [...s.toUpperCase()].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
