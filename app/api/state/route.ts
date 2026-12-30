import { failFrom, session } from '@/lib/session';
import { load } from '@/lib/store';
import { intact } from '@/lib/audit';
import baseline from '@/data/baseline.json';
export const dynamic = 'force-dynamic';
export async function GET() {
  try { const { ws: id, me } = await session(), ws = await load(id); if (!ws || !me) return Response.json({ signedOut: true });
    return Response.json({ me, ws, intact: Object.fromEntries(ws.submissions.map((s) => [s.id, intact(s)])), tests: (baseline as { tests: unknown }).tests }, { headers: { 'cache-control': 'no-store' } });
  } catch (e) { return failFrom(e); }
}
