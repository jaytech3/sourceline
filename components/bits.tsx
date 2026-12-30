'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Cell, Recommendation, Submission } from '@/lib/types';
import { LEVEL_NAME } from '@/lib/people';
import { openPoints } from '@/lib/assemble';
export const usd = (n: unknown) => (typeof n === 'number' ? '$' + n.toLocaleString('en-US') : '');
export const day = (s?: unknown) => (s ? new Date(String(s).length === 10 ? `${s}T12:00:00` : String(s)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '');
export const time = (s: string) => new Date(s).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export const ago = (s: string) => { const m = Math.max(1, Math.round((Date.now() - Date.parse(s)) / 60000)); return m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.floor(m / 1440)} days`; };
export const REC: Record<Recommendation, string> = { quote: 'Quote', decline: 'Decline', refer: 'Refer', ask_broker: 'Ask the broker' };
export const verdict = (s: Submission) => { const a = s.assessment, c = s.case; if (!a || !c) return ''; if (a.recommendation === 'quote') return c.level === 'underwriter' ? 'Quote' : `Quote, by the ${LEVEL_NAME[c.level]}`; if (a.recommendation === 'refer') return `Refer to the ${LEVEL_NAME[c.level]}`; if (a.recommendation === 'decline') return 'Decline'; return `Ask the broker for ${c.missing.map((m) => m.label.toLowerCase()).join(' and ')}`; };
export const next = (s: Submission) => {
  if (s.status === 'new') return 'Not prepared yet'; if (s.status === 'working') return 'Agents are working'; if (s.status === 'failed') return 'Agents could not finish'; if (s.status === 'waiting') return 'Waiting for the broker';
  if (s.status === 'decided') { const d = s.decisions.at(-1)!; return `${d.outcome === 'quote' ? 'Quoted' : 'Declined'} by ${d.by}`; }
  const n = openPoints(s.case).length; return `${verdict(s)}${n && s.assessment?.recommendation !== 'decline' ? `, after ${n} ${n === 1 ? 'check' : 'checks'}` : ''}`;
};
export function Figure({ cell, children, show, on }: { cell?: Cell; children?: ReactNode; show: (c: Cell) => void; on?: Cell | null }) {
  if (!cell || cell.v == null) return <span className="unknown">Missing</span>;
  const label = children ?? (typeof cell.v === 'number' ? cell.v.toLocaleString('en-US') : cell.v);
  if (cell.src?.person) return <span className="src hu" title={`Entered by ${cell.src.person}`}><i>{label}</i></span>;
  if (!cell.src) return <>{label}</>;
  return <button type="button" className={`src${cell.ok ? '' : ' un'}${on === cell ? ' on' : ''}`} title={cell.ok ? `Show in ${cell.src.doc}` : 'The cited words were not found on the page'} onClick={() => show(cell)}><i>{label}</i></button>;
}
export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const r = useRef<HTMLDialogElement>(null); useEffect(() => { r.current?.showModal(); }, []);
  return <dialog ref={r} onClose={close} aria-label={title}><div className="row between" style={{ marginBottom: 14 }}><h2 style={{ margin: 0 }}>{title}</h2><button type="button" className="link" onClick={close}>Close</button></div>{children}</dialog>;
}
export function Form({ go, submit, children, disabled }: { go: (f: FormData) => Promise<string | null>; submit: string; children: ReactNode; disabled?: boolean }) {
  const [busy, setBusy] = useState(false), [bad, setBad] = useState('');
  return <form onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setBad(''); const m = await go(f); setBusy(false); if (m) setBad(m); }}>{children}{bad && <p className="err" role="alert">{bad}</p>}<div><button className="main" disabled={busy || disabled}>{busy ? 'Saving…' : submit}</button></div></form>;
}
