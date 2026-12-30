import { find } from '@/lib/actions';
import { record } from '@/lib/audit';
import { canPrepare } from '@/lib/people';
import { assess, prepare } from '@/lib/pipeline';
import { fail, failFrom, Refused, session } from '@/lib/session';
import { change, load } from '@/lib/store';
export const maxDuration = 300;
const MAX_RUNS = 40;
/** Streams each agent step as one line of JSON, then saves the finished submission. */
export async function POST(req: Request) {
  try {
    const { ws: id, me } = await session(); if (!id || !me) return fail('Choose a role first.', 401);
    if (!canPrepare(me.role)) return fail('Your role can read submissions but not run the agents.', 403);
    if (!process.env.ANTHROPIC_API_KEY) return fail('The agents are not connected on this deployment yet.', 503);
    const b = await req.json(), mode = b.mode === 'assess' ? 'assess' : 'prepare';
    await change(id, (w) => { const s = find(w, b.id); if (s.status === 'decided') throw new Refused('This submission has been decided.'); if (s.status === 'working' && Date.now() - Date.parse(s.steps.at(-1)?.at ?? s.events.at(-1)!.at) < 120_000) throw new Refused('The agents are already working on this.'); if (w.runs >= MAX_RUNS) throw new Refused(`This demo allows ${MAX_RUNS} runs for each visitor.`); w.runs++; s.status = 'working'; record(s, me.name, 'started', mode === 'assess' ? 'Asked the agents to update the recommendation' : 'Asked the agents to prepare this submission'); });
    const enc = new TextEncoder();
    return new Response(new ReadableStream({
      async start(ctl) {
        const say = (x: unknown) => { try { ctl.enqueue(enc.encode(JSON.stringify(x) + '\n')); } catch { /* the visitor left; the run still finishes and saves */ } };
        const beat = setInterval(() => say({ beat: 1 }), 5000);
        try {
          const w = (await load(id))!, s = find(w, b.id);
          if (mode === 'assess') await assess(w, s, (step) => say({ step })); else await prepare(w, s, (step) => say({ step }));
          await change(id, (cur) => { cur.submissions[cur.submissions.findIndex((x) => x.id === s.id)] = s; });
          say({ done: true });
        } catch (e) {
          console.error(e);
          await change(id, (cur) => { const s = find(cur, b.id); s.status = 'failed'; s.error = 'The agents could not finish. Nothing was decided or sent. Try again, or work from the documents.'; record(s, 'Agents', 'failed', e instanceof Error ? e.message.slice(0, 200) : 'Unknown error'); }).catch(() => {});
          say({ error: 'The agents could not finish. Nothing was decided or sent.' });
        } finally { clearInterval(beat); try { ctl.close(); } catch { /* closed */ } }
      },
    }), { headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } });
  } catch (e) { return failFrom(e); }
}
