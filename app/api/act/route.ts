import { actions } from '@/lib/actions';
import { fail, failFrom, session } from '@/lib/session';
import { change } from '@/lib/store';
export async function POST(req: Request) {
  try { const { ws, me } = await session(); if (!ws || !me) return fail('Choose a role first.', 401);
    const b = await req.json(), f = Object.hasOwn(actions, b.type) ? actions[b.type] : null; if (!f) return fail('Unknown action.');
    await change(ws, (w) => f(w, me, b)); return Response.json({ ok: true });
  } catch (e) { return failFrom(e); }
}
