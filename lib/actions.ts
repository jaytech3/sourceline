import type { Draft, GuideChange, Level, Outcome, Submission, Workspace } from './types';
import { openPoints } from './assemble';
import { record } from './audit';
import { canDecide, canPrepare, LEVEL_NAME, PEOPLE, RANK } from './people';
import { MODELS, PROMPT_VERSION } from './agents';
import { deskFor } from './guide';
import { build } from './pipeline';
import { Refused } from './session';
import { money, toDate, toNumber } from './values';

type Me = (typeof PEOPLE)[number];
function need(ok: unknown, message: string): asserts ok { if (!ok) throw new Refused(message); }
const text = (v: unknown, min: number, what: string) => { const s = String(v ?? '').trim(); need(s.length >= min && s.length <= 4000, `${what} needs at least ${min} characters.`); return s; };
export const find = (ws: Workspace, id: unknown): Submission => { const s = ws.submissions.find((x) => x.id === id); need(s, 'That submission was not found.'); return s; };
const editable = (s: Submission) => { need(s.status !== 'decided', 'This submission has been decided, so its record is closed.'); need(s.case && s.status !== 'working', 'The agents have not finished with this submission yet.'); };

/** Recalculates totals, checks and authority after a person changes something. No model is involved. */
function refresh(ws: Workspace, s: Submission) {
  const before = s.case!.insuredValue, g = ws.guides.find((x) => x.version === s.guideVersion) ?? ws.guides.at(-1)!;
  s.case = build(ws, s, g, s.assessment?.classCode ?? null);
  s.assignedTo = deskFor(s.case, s.assessment?.recommendation);
  if (s.assessment && (!s.case.allowed.includes(s.assessment.recommendation) || (s.assessment.recommendation === 'ask_broker' && !s.case.missing.length) || s.case.insuredValue !== before)) s.assessment.stale = true;
}

const NUMBERS = ['building', 'contents', 'businessIncome', 'yearBuilt', 'annualRevenue', 'yearsInBusiness'];
export const actions: Record<string, (ws: Workspace, me: Me, b: Record<string, unknown>) => void> = {
  correct(ws, me, b) {
    const s = find(ws, b.id); editable(s); need(canPrepare(me.role), 'Your role can read this but not change it.');
    const path = String(b.path), field = path.split(':').at(-1)!, reason = text(b.reason, 5, 'The reason');
    const known = path.startsWith('fact:') ? s.case!.facts.some((f) => f.key === field && f.key !== 'insuredValue') : /^loc:[a-z0-9]+:(yearBuilt|construction|sprinklered|state|building|contents|businessIncome)$/.test(path);
    need(known, 'That detail cannot be changed here.');
    const value = NUMBERS.includes(field) ? toNumber(b.value) : field === 'effectiveDate' ? toDate(b.value) : String(b.value ?? '').trim();
    need(value !== null && value !== '', field === 'effectiveDate' ? 'Enter a date such as 03/01/2027.' : 'Enter a value.');
    if (typeof value === 'number') { need(value >= 0, 'Enter a positive number.'); if (field === 'yearBuilt') need(value > 1700 && value <= new Date().getFullYear() + 2, 'Enter a four-digit year.'); }
    s.overrides.push({ path, value, by: me.name, at: new Date().toISOString(), reason }); refresh(ws, s);
    record(s, me.name, 'corrected', `Set ${field} to ${value}. Reason: ${reason}`, { path, value });
  },
  clear(ws, me, b) {
    const s = find(ws, b.id); editable(s); need(canPrepare(me.role), 'Your role can read this but not change it.');
    const p = s.case!.points.find((x) => x.id === b.point); need(p && !p.cleared, 'That point is already settled.');
    const note = text(b.note, 5, 'The note'); let value: number | string | undefined;
    if (p.kind === 'conflict') { const o = p.options?.[Number(b.option)]; need(o, 'Choose one of the values.'); value = o.value; }
    s.cleared[p.id] = { by: me.name, at: new Date().toISOString(), note, value }; refresh(ws, s);
    record(s, me.name, 'settled', `${p.title}: ${value !== undefined ? `chose ${typeof value === 'number' ? money(value) : value}. ` : ''}${note}`, { point: p.id, value });
  },
  send(ws, me, b) {
    const s = find(ws, b.id); need(canPrepare(me.role), 'Your role cannot send emails to brokers.'); need(s.draft?.status === 'draft', 'There is no email waiting to be sent.'); need(s.status !== 'working', 'The agents are still working.');
    const subject = text(b.subject, 3, 'The subject'), body = text(b.body, 20, 'The email'), at = new Date().toISOString();
    s.draft = { ...s.draft, edited: subject !== s.draft.subject || body !== s.draft.body, subject, body, status: 'sent', by: me.name, at };
    s.firstResponseAt ??= at; if (s.draft.kind === 'missing' && s.status === 'prepared') s.status = 'waiting';
    record(s, me.name, 'sent', `Approved and sent an email to ${s.brokerContact} at ${s.broker}: ${subject}`, { subject, body, edited: s.draft.edited });
  },
  decide(ws, me, b) {
    const s = find(ws, b.id); editable(s); need(canDecide(me.role), 'Only an underwriter can quote, decline or refer.');
    const c = s.case!, a = s.assessment!, outcome = b.outcome as Outcome, reason = text(b.reason, 10, 'The reason');
    need(['quote', 'decline', 'refer'].includes(outcome), 'Choose quote, decline or refer.');
    let referTo: Level | undefined;
    if (outcome === 'quote') {
      need(!c.missing.length, `Still missing: ${c.missing.map((m) => m.label.toLowerCase()).join(', ')}.`);
      need(!openPoints(c).length, `Settle first: ${openPoints(c).map((p) => p.title.toLowerCase()).join('; ')}.`);
      need(!a.stale, 'The details changed after the recommendation. Update it first.');
      need(RANK[me.role] >= RANK[c.level], `This needs the ${LEVEL_NAME[c.level]}. Refer it instead.`);
    }
    if (outcome === 'refer') { referTo = b.referTo as Level; need(referTo in RANK && RANK[referTo] > RANK[me.role], 'Refer to someone with higher authority.'); }
    const g = ws.guides.find((x) => x.version === s.guideVersion);
    const followed = outcome === a.recommendation;
    const snapshot = JSON.parse(JSON.stringify({ insuredValue: c.insuredValue, facts: c.facts, locations: c.locations, claims: c.claims, checks: c.checks, missing: c.missing, points: c.points, assessment: a, guide: g, files: s.files.map((f) => f.name), models: MODELS, prompts: PROMPT_VERSION }));
    s.decisions.push({ outcome, by: me.name, role: me.role, at: new Date().toISOString(), reason, followed, referTo, snapshot });
    record(s, me.name, 'decided', `${outcome === 'refer' ? `Referred to the ${LEVEL_NAME[referTo!]}` : outcome === 'quote' ? 'Decided to quote' : 'Declined'}. Reason: ${reason}`, { outcome, recommendation: a.recommendation, followed, insuredValue: c.insuredValue, guideVersion: s.guideVersion, snapshot });
    if (outcome === 'refer') { s.assignedTo = referTo!; s.status = 'prepared'; return; }
    s.status = 'decided';
    if (s.draft?.status !== 'sent' || s.draft.kind !== outcome) {
      const first = s.brokerContact.split(' ')[0], keep = s.draft?.status === 'draft' && s.draft.kind === 'decline' && outcome === 'decline';
      const body = outcome === 'decline' ? `Hi ${first},\n\nThank you for sending us ${s.insured}. We have reviewed it and are not able to offer terms, so we wanted you to know today.\n\nKind regards,\nTarnfield Commercial Insurance` : `Hi ${first},\n\nThank you for sending us ${s.insured}. ${me.name} has reviewed it and will prepare a quote. We will be in touch with terms.\n\nKind regards,\nTarnfield Commercial Insurance`;
      if (!keep) s.draft = { kind: outcome === 'decline' ? 'decline' : 'progress', to: s.brokerContact, subject: `Re: ${s.subject}`, body, status: 'draft' } satisfies Draft;
    }
    // The client confirmed the policy system can create and read records, not update them, so each decision creates one.
    const id = `P-${88010 + ws.policy.length}`;
    ws.policy.push({ id, createdAt: new Date().toISOString(), submission: s.ref, data: { insured: s.insured, broker: s.broker, insuredValue: c.insuredValue, startDate: c.facts.find((f) => f.key === 'effectiveDate')?.cell.v, locations: c.locations.length, claims: c.claims.length, outcome, decidedBy: me.name, reason } });
    s.policyRecord = id; record(s, 'Policy system', 'created', `Created record ${id}`, { id });
  },
  propose(ws, me, b) {
    need(['operations', 'cuo', 'senior'].includes(me.role), 'Your role cannot propose changes to the guide.');
    const g = ws.guides.at(-1)!, field = b.field as GuideChange['field']; need(['frameMax', 'minYear', 'maxClaims', 'maxIncurred', 'sprinklerOver'].includes(field), 'That limit cannot be changed here.');
    const to = toNumber(b.to); need(to !== null && to > 0 && to !== g[field], 'Enter a new value.');
    ws.changes.unshift({ id: crypto.randomUUID(), field, from: g[field], to, reason: text(b.reason, 10, 'The reason'), by: me.name, at: new Date().toISOString(), status: 'proposed' });
  },
  review(ws, me, b) {
    need(['cuo', 'compliance'].includes(me.role), 'Only the Chief Underwriting Officer or Compliance can approve a change.');
    const ch = ws.changes.find((x) => x.id === b.change); need(ch?.status === 'proposed', 'That change has already been reviewed.'); need(ch.by !== me.name, 'Someone else must approve a change you proposed.');
    ch.status = b.approve ? 'approved' : 'rejected'; ch.decidedBy = me.name; ch.decidedAt = new Date().toISOString();
    if (b.approve) ws.guides.push({ ...ws.guides.at(-1)!, version: ws.guides.length + 1, effective: ch.decidedAt.slice(0, 10), [ch.field]: ch.to });
  },
};
