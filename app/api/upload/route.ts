import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { find } from '@/lib/actions';
import { record } from '@/lib/audit';
import { LIMITS, parseFile } from '@/lib/parse';
import { canPrepare } from '@/lib/people';
import { fail, failFrom, Refused, session } from '@/lib/session';
import { change, saveUpload } from '@/lib/store';
import type { Submission } from '@/lib/types';
export async function POST(req: Request) {
  try {
    const { ws, me } = await session(); if (!ws || !me) return fail('Choose a role first.', 401); if (!canPrepare(me.role)) return fail('Your role cannot add submissions.', 403);
    const f = await req.formData(), target = f.get('id') as string | null, files: Submission['files'] = [];
    if (f.get('sampleReply') && target) {
      if (!['delmar', 'hollis'].includes(target)) return fail('There is no sample reply for this one.');
      for (const name of await readdir(path.join(process.cwd(), 'public/replies', target))) files.push({ name, sample: `replies/${target}/${name}` });
    } else {
      const up = f.getAll('files').filter((x): x is File => typeof x !== 'string');
      if (!up.length) return fail('Add at least one PDF or .xlsx file.'); if (up.length > LIMITS.files) return fail(`Add up to ${LIMITS.files} files.`);
      if (up.reduce((n, x) => n + x.size, 0) > LIMITS.bytes) return fail('The files are larger than 4 MB in total.');
      for (const x of up) { const bytes = new Uint8Array(await x.arrayBuffer()); try { await parseFile(x.name, bytes); } catch (e) { return fail(e instanceof Error && e.message.startsWith(x.name) ? e.message : `${x.name} could not be opened.`); } files.push({ name: x.name, url: await saveUpload(ws, x.name, bytes) }); }
    }
    const { result } = await change(ws, (w) => {
      if (target) {
        const s = find(w, target); if (s.status === 'decided') throw new Refused('This submission has been decided.'); if (s.status === 'working') throw new Refused('The agents are still working on this.');
        const names = new Set(s.files.map((x) => x.name)); for (const x of files) { let n = x.name, i = 2; while (names.has(n)) n = x.name.replace(/(\.\w+)$/, ` (${i++})$1`); names.add(n); s.files.push({ ...x, name: n }); }
        s.hasReply = false; s.status = 'new'; record(s, 'Shared inbox', 'reply', `${s.broker} replied with ${files.map((x) => x.name).join(', ')}`); return s.id;
      }
      const at = new Date().toISOString(), id = crypto.randomUUID().slice(0, 8), clean = (k: string, d: string) => String(f.get(k) || d).slice(0, 4000);
      const s: Submission = { id, ref: `S-${2401 + w.submissions.length}`, broker: clean('broker', 'Uploaded'), brokerContact: clean('contact', 'Broker'), subject: clean('subject', files[0].name), body: clean('body', ''), insured: clean('subject', files[0].name), files, receivedAt: at, status: 'new', assignedTo: 'underwriter', reads: [], overrides: [], cleared: {}, steps: [], events: [], decisions: [] };
      record(s, me.name, 'received', `Uploaded with ${files.length} files`, { files: files.map((x) => x.name) }); w.submissions.unshift(s); return id;
    });
    return Response.json({ id: result });
  } catch (e) { return failFrom(e); }
}
