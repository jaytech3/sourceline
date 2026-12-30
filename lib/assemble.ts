import type { Case, Cell, DocRead, Fact, FieldKey, Guide, LocKey, Location, Missing, Point, Submission } from './types';
import { allowed, higher, levelFor, locTotal, runChecks } from './guide';
import { money, squash } from './values';

const LABEL: Record<FieldKey, string> = { insuredName: 'Insured', businessDescription: 'Business', mailingAddress: 'Mailing address', yearsInBusiness: 'Years in business', annualRevenue: 'Annual revenue', effectiveDate: 'Start date', currentCarrier: 'Current insurer', glLimit: 'Liability limit requested', ammonia: 'Ammonia refrigeration', cancelled: 'Cancelled or not renewed', statedTotal: "Broker's stated total" };
const ORDER: FieldKey[] = ['insuredName', 'businessDescription', 'effectiveDate', 'annualRevenue', 'yearsInBusiness', 'currentCarrier', 'glLimit', 'mailingAddress', 'ammonia', 'cancelled'];
const REQUIRED: FieldKey[] = ['insuredName', 'businessDescription', 'effectiveDate'];
const COMPARED: FieldKey[] = ['effectiveDate', 'annualRevenue'];
export const applicationFirst = (reads: DocRead[]) => [...reads].sort((a, b) => Number(b.type === 'application') - Number(a.type === 'application'));
export const locId = (l: Location) => squash(l.address?.v ?? '') || squash(l.city?.v ?? '');

/** Puts what the agents read together, in plain code. Runs again whenever a person corrects something. */
export function assemble(reads: DocRead[], sub: Pick<Submission, 'overrides' | 'cleared'>, g: Guide, classCode: string | null, duplicateOf: string | null): Case {
  const by = (path: string) => sub.overrides.filter((o) => o.path === path).at(-1);
  const personCell = (o: NonNullable<ReturnType<typeof by>>): Cell => ({ v: o.value, ok: true, src: { doc: '', person: `${o.by}: ${o.reason}` } });
  const points: Point[] = [];

  // Locations: later documents fill gaps in earlier ones, matched on address.
  const locations: Location[] = [];
  for (const l of reads.flatMap((r) => r.locations)) {
    const same = locations.find((x) => locId(x) && locId(x) === locId(l));
    if (!same) { locations.push(structuredClone(l)); continue; }
    for (const k of Object.keys(l) as LocKey[]) if (same[k]?.v == null && l[k]?.v != null) same[k] = l[k];
  }
  for (const l of locations) for (const k of ['yearBuilt', 'construction', 'sprinklered', 'state', 'building', 'contents', 'businessIncome'] as LocKey[]) { const o = by(`loc:${locId(l)}:${k}`); if (o) l[k] = personCell(o); }

  // The signed application is the best source, so its wording wins over an email or a letter.
  const hits = applicationFirst(reads).flatMap((r) => r.fields);
  const facts: Fact[] = ORDER.map((key) => {
    const o = by(`fact:${key}`), all = hits.filter((h) => h.key === key && h.cell.v != null).map((h) => h.cell), good = all.filter((c) => c.ok);
    if (o) return { key, label: LABEL[key], cell: personCell(o), others: all, status: 'person' };
    if (!all.length) return { key, label: LABEL[key], cell: { v: null, ok: false }, others: [], status: 'missing' };
    const cell = good[0] ?? all[0], others = good.filter((c) => c !== cell), differs = COMPARED.includes(key) && others.some((c) => c.v !== cell.v);
    return { key, label: LABEL[key], cell, others, status: differs ? 'conflict' : good.length ? 'ok' : 'unverified' };
  });

  // Insured value is always added up here from the locations. A stated total is only ever compared with it.
  const sum = locations.reduce((n, l) => n + locTotal(l), 0);
  const stated = hits.filter((h) => h.key === 'statedTotal' && h.cell.ok && typeof h.cell.v === 'number').map((h) => h.cell);
  // "$18.4m" in a covering note agrees with $18,400,000: compare at the precision the broker used.
  const agrees = (c: Cell) => { const step = /\d\s*(m|mm|million)\b/i.test(c.raw ?? '') ? 50_000 : 1; return Math.abs((c.v as number) - sum) <= step; };
  const off = stated.filter((c) => sum > 0 && !agrees(c));
  if (off.length) {
    const diff = Math.abs((off[0].v as number) - sum);
    const last = [...locations].reverse(); let run = 0, n = 0; for (const l of last) { run += locTotal(l); n++; if (run >= diff) break; }
    const hint = (off[0].v as number) < sum && run === diff ? ` The difference equals the last ${n === 1 ? 'location' : `${n} locations`} in the schedule, so the broker's total may not include ${n === 1 ? 'it' : 'them'}.` : '';
    points.push({ id: `value:${sum}:${off[0].v}`, kind: 'conflict', title: 'Insured value does not match', detail: `The ${locations.length} locations add up to ${money(sum)}, but the broker states ${money(off[0].v as number)}. That is ${money(diff)} apart.${hint}`, options: [{ label: `${money(sum)}, added up from the schedule`, value: sum }, ...[...new Map(off.map((c) => [c.v, c])).values()].map((c) => ({ label: `${money(c.v as number)}, stated by the broker`, value: c.v as number, src: c.src }))] });
  }
  for (const f of facts.filter((f) => f.status === 'conflict')) points.push({ id: `fact:${f.key}:${[f.cell, ...f.others].map((c) => c.v).join('|')}`, kind: 'conflict', title: `${f.label} differs between documents`, detail: 'Choose the right one.', options: [...new Map([f.cell, ...f.others].map((c) => [c.v, c])).values()].map((c) => ({ label: String(c.v), value: c.v!, src: c.src })) });
  for (const r of reads) {
    if (r.scan) points.push({ id: `scan:${r.doc}`, kind: 'scan', title: `${r.doc} is a scan`, detail: 'It has no text to check against, so please compare what was read with the page yourself.' });
    if (r.instructions) points.push({ id: `instructions:${r.doc}`, kind: 'instructions', title: `${r.doc} contains text aimed at automated systems`, detail: `"${r.instructions}" The agents did not act on it.` });
    if (r.rejected.length) points.push({ id: `unverified:${r.doc}:${r.rejected.length}`, kind: 'unverified', title: `Some values in ${r.doc} could not be confirmed`, detail: `${r.rejected.slice(0, 5).join('; ')}. The words cited were not found on the page.` });
  }
  for (const p of points) if (sub.cleared[p.id]) p.cleared = sub.cleared[p.id];
  const chosen = points.find((p) => p.id.startsWith('value:'))?.cleared?.value;
  const insuredValue = typeof chosen === 'number' ? chosen : sum;
  for (const f of facts) { const c = points.find((p) => p.id.startsWith(`fact:${f.key}:`))?.cleared; if (c?.value !== undefined) { const hit = [f.cell, ...f.others].find((x) => x.v === c.value); if (hit) { f.others = [f.cell, ...f.others].filter((x) => x !== hit); f.cell = hit; } f.status = 'ok'; } }
  facts.splice(2, 0, { key: 'insuredValue', label: 'Total insured value', cell: { v: insuredValue || null, ok: sum > 0 }, others: stated, status: !sum ? 'missing' : off.length && chosen === undefined ? 'conflict' : 'ok' });

  const seen = new Set<string>();
  const claims = reads.flatMap((r) => r.claims).filter((c) => { const k = `${c.date.v}|${c.incurred.v}|${squash(c.location.v)}`; return !seen.has(k) && !!seen.add(k); });
  const incurred = claims.reduce((n, c) => n + (typeof c.incurred.v === 'number' ? c.incurred.v : 0), 0);
  const years = (r: DocRead) => (r.period?.from.ok && r.period.to.ok ? (Date.parse(String(r.period.to.v)) - Date.parse(String(r.period.from.v))) / 31_557_600_000 : 0);
  const best = reads.filter((r) => r.period).sort((a, b) => years(b) - years(a))[0];
  // Five policy years, allowing for a loss run valued part-way through the current one.
  const enough = best && years(best) >= g.claimsYears - 0.5;
  const claimsPeriod = enough ? `${best.period!.from.v} to ${best.period!.to.v}` : null;

  const missing: Missing[] = facts.filter((f) => REQUIRED.includes(f.key as FieldKey) && f.status === 'missing').map((f) => ({ key: f.key, label: f.label, detail: 'Not found in any document' }));
  const gap = (k: LocKey, label: string) => { const xs = locations.filter((l) => l[k]?.v == null || l[k]?.v === ''); if (xs.length) missing.push({ key: k, label, detail: xs.length === locations.length ? `All ${xs.length} locations` : xs.slice(0, 5).map((l) => l.address?.v ?? l.city?.v).join('; ') }); };
  if (!locations.length || !sum) missing.push({ key: 'locations', label: 'Schedule of locations and values', detail: 'Not found in any document' });
  if (locations.length) { gap('yearBuilt', 'Year built'); gap('construction', 'Construction type'); gap('state', 'State'); }
  if (!claimsPeriod) missing.push({ key: 'claimsHistory', label: `Claims history for ${g.claimsYears} years`, detail: best ? 'The loss run covers a shorter period' : 'No loss run received' });

  const base = { facts, locations, claims, claimsPeriod, incurred };
  const checks = runChecks(g, base, classCode, duplicateOf);
  const valueLevel = levelFor(g, insuredValue);
  // Any exception goes at least one level up, whatever the size.
  const level = checks.some((k) => k.result === 'exception') ? higher(valueLevel, 'senior') : valueLevel;
  return { ...base, insuredValue, points, checks, missing, allowed: allowed(checks, missing.length), valueLevel, level };
}
export const openPoints = (c?: Case) => c?.points.filter((p) => !p.cleared) ?? [];
