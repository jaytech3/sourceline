import { cookies } from 'next/headers';
import { person } from '@/lib/people';
import { fail, failFrom } from '@/lib/session';
import { create, load } from '@/lib/store';
const opts = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 30 };
export async function POST(req: Request) {
  try {
    const b = await req.json().catch(() => ({})), p = person(b.person); if (!p) return fail('Choose a role.');
    const c = await cookies(); let ws = b.reset ? null : await load(c.get('ws')?.value); ws ??= await create();
    c.set('ws', ws.id, opts); c.set('who', p.id, opts);
    return Response.json({ ok: true });
  } catch (e) { return failFrom(e); }
}
