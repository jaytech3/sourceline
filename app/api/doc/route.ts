import { find } from '@/lib/actions';
import { parseFile } from '@/lib/parse';
import { loadFile } from '@/lib/pipeline';
import { fail, failFrom, session } from '@/lib/session';
import { load } from '@/lib/store';
export async function GET(req: Request) {
  try {
    const q = new URL(req.url).searchParams, { ws: id } = await session(), ws = await load(id); if (!ws) return fail('Choose a role first.', 401);
    const f = find(ws, q.get('id')).files.find((x) => x.name === q.get('file')); if (!f) return fail('File not found.', 404);
    const bytes = await loadFile(f);
    if (/\.xlsx$/i.test(f.name)) return Response.json({ sheets: (await parseFile(f.name, bytes)).sheets });
    return new Response(Buffer.from(bytes), { headers: { 'content-type': 'application/pdf', 'cache-control': 'private, max-age=600', 'x-content-type-options': 'nosniff' } });
  } catch (e) { return failFrom(e); }
}
