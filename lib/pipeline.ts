import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Guide, Step, Submission, Workspace } from './types';
import { analyse, defaultModels, mapSheets, MODELS, PROMPT_VERSION, readDocument, writeDraft } from './agents';
import { deskFor } from './guide';
import { applicationFirst, assemble } from './assemble';
import { record } from './audit';
import { parseEmail, parseFile, type Parsed } from './parse';
import { readUpload } from './store';
import { accountName } from './values';

export async function loadFile(f: Submission['files'][number]): Promise<Uint8Array> {
  if (f.sample) return new Uint8Array(await readFile(path.join(process.cwd(), 'public', f.sample)));
  return readUpload(f.url!);
}
export function duplicateOf(ws: Pick<Workspace, 'submissions'>, s: Submission): string | null {
  const name = accountName(s.insured), hit = ws.submissions.find((o) => o.id !== s.id && o.broker !== s.broker && accountName(o.insured) === name && o.receivedAt < s.receivedAt);
  return hit ? `${hit.broker} sent the same business first (${hit.ref})` : null;
}
export const build = (ws: Pick<Workspace, 'submissions'>, s: Submission, g: Guide, code: string | null) => assemble(s.reads, s, g, code, duplicateOf(ws, s));

/** The whole run for one submission. The caller saves the result. Nothing here can decide or send anything. */
export async function prepare(ws: Pick<Workspace, 'submissions' | 'guides'>, s: Submission, onStep: (x: Step) => void, models = defaultModels()): Promise<Submission> {
  const g = ws.guides.at(-1)!;
  s.steps = []; s.error = undefined; s.guideVersion = g.version;
  const log = (x: Step) => { s.steps.push(x); onStep(x); };
  const parsed: Parsed[] = [parseEmail(s.body), ...(await Promise.all(s.files.map(async (f) => parseFile(f.name, await loadFile(f)))))];
  const again = async <T>(f: () => Promise<T>) => { try { return await f(); } catch { return f(); } };
  s.reads = await Promise.all(parsed.map((p) => again(() => (p.kind === 'sheet' ? mapSheets(p, models, log) : readDocument(p, models, log)))));
  const name = applicationFirst(s.reads).flatMap((r) => r.fields).find((f) => f.key === 'insuredName' && f.cell.ok)?.cell.v;
  if (name) s.insured = String(name);
  record(s, 'Agents', 'read', `Read ${parsed.length} documents`, { documents: parsed.map((p) => p.name), model: MODELS.reader, prompts: PROMPT_VERSION });
  await assess(ws, s, onStep, models, parsed);
  return s;
}
export async function assess(ws: Pick<Workspace, 'submissions' | 'guides'>, s: Submission, onStep: (x: Step) => void, models = defaultModels(), parsed?: Parsed[]) {
  const g = ws.guides.at(-1)!, log = (x: Step) => { s.steps.push(x); onStep(x); };
  parsed ??= [parseEmail(s.body), ...(await Promise.all(s.files.map(async (f) => parseFile(f.name, await loadFile(f)))))];
  const r = await analyse(s, parsed, s.reads, g, models, log, (code) => build(ws, s, g, code || null));
  s.case = r.case; s.assessment = r.assessment; s.guideVersion = g.version; s.assignedTo = deskFor(r.case, r.assessment.recommendation);
  record(s, 'Agents', 'recommend', `Recommended: ${r.assessment.recommendation.replace('_', ' the ')}. ${r.assessment.headline}`, { recommendation: r.assessment, insuredValue: r.case.insuredValue, level: r.case.level, checks: r.case.checks, guideVersion: g.version, model: MODELS.analyst, prompts: PROMPT_VERSION });
  s.draft = await writeDraft(s, r.case, r.assessment.recommendation, [...new Set(ws.submissions.map((x) => x.broker))].filter((b) => b !== s.broker), models, log);
  s.status = 'prepared';
}
