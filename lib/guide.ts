import type { Case, Check, Guide, Level, Location, Recommendation } from './types';
import { RANK } from './people';
import { money, squash } from './values';

/** Our own version of the appetite guide. The client confirmed the authority limits and asked us to write the rest. */
export const GUIDE_V1: Guide = {
  version: 1, effective: '2027-01-01',
  accepted: { WHS: 'Dry goods warehouse or wholesale distributor', SST: 'Self storage', PRT: 'Commercial printing', MCH: 'Machine shop or metalworking', FOO: 'Food processing, no deep frying', HOT: 'Hotel or motel', OFF: 'Office, medical or dental practice', RET: 'Retail store', CLD: 'Cold storage' },
  notAccepted: { WDW: 'Woodworking or furniture manufacturing', CHM: 'Chemical or plastics manufacturing', RCY: 'Recycling or scrap yard', NIT: 'Nightclub or bar', VAC: 'Vacant building', OTH: 'Any business not listed in the guide' },
  states: ['GA', 'IA', 'IL', 'IN', 'KY', 'MI', 'MN', 'MO', 'NC', 'OH', 'PA', 'SC', 'TN', 'WI'],
  construction: ['Fire resistive', 'Masonry non-combustible', 'Non-combustible', 'Joisted masonry', 'Frame'],
  frameMax: 2_500_000, minYear: 1960, maxClaims: 3, maxIncurred: 250_000, sprinklerOver: 10_000_000, claimsYears: 5,
  limits: { underwriter: 10_000_000, senior: 50_000_000 },
};
export const levelFor = (g: Guide, value: number): Level => (value <= g.limits.underwriter ? 'underwriter' : value <= g.limits.senior ? 'senior' : 'cuo');
const place = (l: Location) => String(l.address?.v ?? l.city?.v ?? 'a location');
export const locTotal = (l: Location) => {
  const parts = [l.building, l.contents, l.businessIncome].map((c) => c?.v).filter((v): v is number => typeof v === 'number');
  return parts.length ? parts.reduce((a, b) => a + b, 0) : typeof l.total?.v === 'number' ? l.total.v : 0;
};

export function runChecks(g: Guide, c: Pick<Case, 'locations' | 'claims' | 'claimsPeriod' | 'incurred' | 'facts'>, classCode: string | null, duplicateOf: string | null): Check[] {
  const L = c.locations, out: Check[] = [];
  const add = (id: string, rule: string, bad: string[], ok: string, unknown = false) => out.push({ id, rule, result: bad.length ? 'exception' : unknown ? 'unknown' : 'pass', detail: bad.length ? bad.join('; ') : unknown ? 'Not enough information yet' : ok });
  const list = (xs: Location[], f: (l: Location) => string) => (xs.length > 4 ? [`${xs.length} locations, starting with ${f(xs[0])}`] : xs.map(f));
  const accepted = classCode ? g.accepted[classCode] : undefined;
  add('G-01', 'Business type is one we accept', classCode && !accepted ? [`${g.notAccepted[classCode] ?? classCode} is not accepted`] : [], accepted ?? '', !classCode);
  const am = c.facts.find((f) => f.key === 'ammonia')?.cell;
  add('G-02', 'Ammonia refrigeration is referred', am?.ok && /^yes/i.test(String(am.v)) ? ['The application says ammonia refrigeration is present'] : [], 'None declared', classCode === 'CLD' && !am?.ok);
  add('G-03', 'Every location is in an accepted state', list(L.filter((l) => l.state?.v && !g.states.includes(String(l.state.v).toUpperCase())), (l) => `${place(l)} is in ${l.state!.v}`), 'All locations are in accepted states', !L.length || L.some((l) => !l.state?.v));
  const known = (l: Location) => g.construction.some((k) => squash(k) === squash(l.construction?.v));
  add('G-04', `Construction is accepted, and frame buildings are under ${money(g.frameMax)}`, list(L.filter((l) => l.construction?.v && (!known(l) || (squash(l.construction.v) === 'frame' && locTotal(l) > g.frameMax))), (l) => `${place(l)} is ${String(l.construction!.v).toLowerCase()} construction, insured for ${money(locTotal(l))}`), 'All accepted', !L.length || L.some((l) => !l.construction?.v));
  add('G-05', `Buildings were built in ${g.minYear} or later`, list(L.filter((l) => typeof l.yearBuilt?.v === 'number' && l.yearBuilt.v < g.minYear), (l) => `${place(l)} was built in ${l.yearBuilt!.v}`), 'All within the limit', !L.length || L.some((l) => typeof l.yearBuilt?.v !== 'number'));
  add('G-06', `Fewer than ${g.maxClaims} claims, and no more than ${money(g.maxIncurred)}, in ${g.claimsYears} years`, c.claims.length >= g.maxClaims || c.incurred > g.maxIncurred ? [`${c.claims.length} claims, ${money(c.incurred)} incurred`] : [], `${c.claims.length} ${c.claims.length === 1 ? 'claim' : 'claims'}, ${money(c.incurred)} incurred`, !c.claimsPeriod);
  add('G-07', `Locations over ${money(g.sprinklerOver)} have sprinklers`, list(L.filter((l) => locTotal(l) > g.sprinklerOver && !/^y/i.test(String(l.sprinklered?.v ?? ''))), (l) => `${place(l)} is insured for ${money(locTotal(l))} with no sprinklers confirmed`), 'Met', !L.length);
  add('G-08', 'No other broker has already sent this business', duplicateOf ? [duplicateOf] : [], 'No earlier submission found');
  return out;
}

/** What the agent may recommend is decided here, by the guide, before it writes a word. */
export function allowed(checks: Check[], missing: number): Recommendation[] {
  const bad = (id: string) => checks.some((k) => k.id === id && k.result === 'exception');
  if (bad('G-01') || bad('G-03')) return ['decline', 'refer'];
  if (missing) return ['ask_broker'];
  if (checks.some((k) => k.result === 'exception')) return ['refer', 'decline'];
  return ['quote', 'refer', 'decline'];
}
/** An underwriter may decline at any size. Only writing an exception needs higher authority. */
export const deskFor = (c: Case, r?: Recommendation): Level => (r === 'decline' ? 'underwriter' : c.level);
export const higher = (a: Level, b: Level) => (RANK[a] >= RANK[b] ? a : b);
