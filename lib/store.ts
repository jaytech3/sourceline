import { BlobPreconditionFailedError, get, head, put } from '@vercel/blob';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type { Submission, Workspace } from './types';
import { GUIDE_V1 } from './guide';
import { record, rebase } from './audit';
import samples from '@/data/samples.json';
import baseline from '@/data/baseline.json';

/* Each visitor gets a private copy of the demo, held as one document and saved with a version check. */
const onBlob = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const dir = path.join(process.cwd(), '.data');
const key = (id: string) => `ws/${id}.json`;

type Sample = (typeof samples)[number];
export function fresh(x: Sample, now: number, n: number): Submission {
  const s: Submission = { id: x.id, ref: `S-${2401 + n}`, broker: x.broker, brokerContact: x.brokerContact, subject: x.subject, body: x.body, insured: x.insured, files: x.files.map((name) => ({ name, sample: `samples/${x.id}/${name}` })), receivedAt: new Date(now - x.hoursAgo * 3_600_000).toISOString(), status: 'new', assignedTo: 'underwriter', reads: [], overrides: [], cleared: {}, steps: [], events: [], decisions: [], hasReply: x.id === 'delmar' || x.id === 'hollis' };
  record(s, 'Shared inbox', 'received', `Received from ${x.broker} with ${x.files.length} attachments`, { files: x.files }, s.receivedAt);
  return s;
}
export function newWorkspace(id: string = randomUUID()): Workspace {
  const now = Date.now(), ready = (baseline as unknown as { submissions: Submission[] }).submissions;
  const submissions = samples.map((x, i) => {
    const b = ready.find((r) => r.id === x.id);
    return b && !x.live ? rebase(structuredClone(b), now - x.hoursAgo * 3_600_000) : fresh(x, now, i);
  });
  return { id, createdAt: new Date(now).toISOString(), runs: 0, submissions, guides: [GUIDE_V1], changes: [], policy: [] };
}
async function read(id: string, toChange = false): Promise<{ ws: Workspace; etag?: string } | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  if (!onBlob()) { try { return { ws: JSON.parse(await readFile(path.join(dir, `${id}.json`), 'utf8')) }; } catch { return null; } }
  // The version is read before the content. If a save lands in between, ours is refused and we start again.
  const etag = toChange ? await head(key(id)).then((h) => h.etag, () => undefined) : undefined;
  const r = await get(key(id), { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200) return null;
  return { ws: JSON.parse(await new Response(r.stream).text()), etag };
}
async function write(ws: Workspace, etag?: string) {
  if (!onBlob()) { await mkdir(dir, { recursive: true }); await writeFile(path.join(dir, `${ws.id}.json`), JSON.stringify(ws)); return; }
  await put(key(ws.id), JSON.stringify(ws), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, ...(etag ? { ifMatch: etag } : {}) });
}
export const load = async (id?: string) => (id ? (await read(id))?.ws ?? null : null);
export async function create() { const ws = newWorkspace(); await write(ws); return ws; }
/** Load, change, save. If someone else saved in between, load again and repeat, so nothing is lost. */
export async function change<T>(id: string, f: (ws: Workspace) => T | Promise<T>): Promise<{ ws: Workspace; result: T }> {
  for (let i = 0; ; i++) {
    const r = await read(id, true); if (!r) throw new Error('This session has ended. Please choose a role again.');
    const result = await f(r.ws);
    try { await write(r.ws, r.etag); return { ws: r.ws, result }; } catch (e) { if (!(e instanceof BlobPreconditionFailedError) || i >= 4) throw e; await new Promise((ok) => setTimeout(ok, 80 * 2 ** i)); }
  }
}
export async function saveUpload(ws: string, name: string, bytes: Uint8Array): Promise<string> {
  const p = `files/${ws}/${randomUUID()}-${name.replace(/[^\w. ()-]/g, '_')}`;
  if (!onBlob()) { await mkdir(path.join(dir, path.dirname(p)), { recursive: true }); await writeFile(path.join(dir, p), bytes); return p; }
  await put(p, Buffer.from(bytes), { access: 'private', addRandomSuffix: false }); return p;
}
export async function readUpload(p: string): Promise<Uint8Array> {
  if (p.includes('..') || !p.startsWith('files/')) throw new Error('Unknown file');
  if (!onBlob()) return new Uint8Array(await readFile(path.join(dir, p)));
  const r = await get(p, { access: 'private' }); if (!r || r.statusCode !== 200) throw new Error('The file could not be opened');
  return new Uint8Array(await new Response(r.stream).arrayBuffer());
}
