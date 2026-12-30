'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { PEOPLE } from '@/lib/people';
import type { Step, Workspace } from '@/lib/types';

type Me = (typeof PEOPLE)[number];
type App = { me: Me; ws: Workspace; intact: Record<string, boolean>; tests: any; reload: () => Promise<void>; act: (b: Record<string, unknown>) => Promise<string | null>; run: (id: string, mode?: string) => Promise<void>; live: Record<string, Step[]>; runError: Record<string, string> };
const Ctx = createContext<App | null>(null);
export const useApp = () => useContext(Ctx)!;
const post = (url: string, body: unknown) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

export function Shell({ children }: { children: ReactNode }) {
  const [data, setData] = useState<any>(null), [bad, setBad] = useState(''), [live, setLive] = useState<Record<string, Step[]>>({}), [runError, setRunError] = useState<Record<string, string>>({}), path = usePathname();
  const reload = useCallback(async () => { try { const r = await fetch('/api/state', { cache: 'no-store' }), j = await r.json(); if (j.error) throw new Error(j.error); setData(j); setBad(''); } catch { setBad('The app could not load. Check your connection and try again.'); } }, []);
  useEffect(() => { reload(); }, [reload]);
  const enter = async (person: string, reset = false) => { setBad(''); const r = await post('/api/session', { person, reset }); if (!r.ok) setBad((await r.json()).error); else await reload(); };
  const act = useCallback(async (b: Record<string, unknown>) => { try { const r = await post('/api/act', b), j = await r.json(); await reload(); return j.error ?? null; } catch { return 'That did not save. Check your connection and try again.'; } }, [reload]);
  const run = useCallback(async (id: string, mode = 'prepare') => {
    setLive((l) => ({ ...l, [id]: [] })); setRunError((e) => ({ ...e, [id]: '' }));
    const fail = (m: string) => setRunError((e) => ({ ...e, [id]: m }));
    try {
      const r = await post('/api/run', { id, mode });
      if (!r.ok || !r.body) fail((await r.json().catch(() => ({}))).error ?? 'The agents could not start.');
      else { const rd = r.body.getReader(), dec = new TextDecoder(); let buf = ''; for (;;) { const { done, value } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); const lines = buf.split('\n'); buf = lines.pop()!; for (const l of lines.filter(Boolean)) { const m = JSON.parse(l); if (m.step) setLive((x) => ({ ...x, [id]: [...(x[id] ?? []), m.step] })); if (m.error) fail(m.error); } } }
    } catch { fail('The connection dropped. The agents may still be finishing, so refresh in a minute.'); }
    await reload(); setLive((l) => { const { [id]: _, ...rest } = l; return rest; });
  }, [reload]);
  if (bad && !data) return <main><p className="err" role="alert">{bad}</p><p style={{ marginTop: 12 }}><button onClick={reload}>Try again</button></p></main>;
  if (!data) return <main><p className="soft work">Opening…</p></main>;
  if (data.signedOut) return <Door enter={enter} bad={bad} />;
  const nav = [['/', 'Inbox'], ['/records', 'Records'], ['/guide', 'Appetite guide'], ['/tests', 'Agent tests']];
  return <Ctx.Provider value={{ ...data, reload, act, run, live, runError }}>
    <header className="bar"><Link href="/" className="word"><span>Sourceline</span></Link>
      <nav aria-label="Main">{nav.map(([h, t]) => <Link key={h} href={h} aria-current={(h === '/' ? path === '/' || path.startsWith('/s/') || path === '/new' : path.startsWith(h)) ? 'page' : undefined}>{t}</Link>)}</nav>
      <label className="who"><span className="soft">Working as</span><select style={{ marginTop: 0 }} aria-label="Working as" value={data.me.id} onChange={(e) => enter(e.target.value)}>{PEOPLE.map((p) => <option key={p.id} value={p.id}>{p.name}, {p.title}</option>)}</select></label>
    </header>{children}
  </Ctx.Provider>;
}
function Door({ enter, bad }: { enter: (p: string) => Promise<void>; bad: string }) {
  const [busy, setBusy] = useState('');
  return <div className="door"><p className="word" style={{ marginBottom: 30 }}><span>Sourceline</span></p><h1>Every submission ready to decide, <mark>every figure traced to its source.</mark></h1>
    <p className="soft" style={{ fontSize: 17, maxWidth: '58ch', margin: '18px 0 34px' }}>Agents read what brokers send, check it against Tarnfield’s appetite guide and prepare it for an underwriter. A person makes every decision.</p>
    <h2>Choose who you are</h2><div className="roles">{PEOPLE.map((p) => <button key={p.id} disabled={!!busy} onClick={async () => { setBusy(p.id); await enter(p.id); setBusy(''); }}><b>{p.name}</b>{p.title}<span className="soft small" style={{ display: 'block', marginTop: 5 }}>{busy === p.id ? 'Opening…' : p.does}</span></button>)}</div>
    {bad && <p className="err" role="alert">{bad}</p>}
    <p className="soft small">Tarnfield, its brokers and all submissions are fictional. You get a private copy, so try anything. Choosing a role stands in for Microsoft 365 sign-in.</p></div>;
}
