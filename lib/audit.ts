import { createHash } from 'node:crypto';
import type { Event, Submission } from './types';
const digest = (e: Omit<Event, 'hash'>) => createHash('sha256').update(JSON.stringify([e.at, e.who, e.kind, e.text, e.data ?? null, e.prev])).digest('hex').slice(0, 24);
/** Adds an entry that includes the fingerprint of the one before it, so a later edit to any entry shows. */
export function record(s: Submission, who: string, kind: string, text: string, data?: unknown, at = new Date().toISOString()) {
  const e = JSON.parse(JSON.stringify({ at, who, kind, text, data, prev: s.events.at(-1)?.hash ?? 'start' }));
  s.events.push({ ...e, hash: digest(e) });
}
export const intact = (s: Submission) => s.events.every((e, i) => e.prev === (s.events[i - 1]?.hash ?? 'start') && e.hash === digest(e));
/** Sample data only: moves a prepared sample's times to today so the demo inbox is current, and re-links its entries. */
export function rebase(s: Submission, receivedAt: number): Submission {
  const shift = receivedAt - Date.parse(s.receivedAt), move = (t: string) => new Date(Date.parse(t) + shift).toISOString(), old = s.events;
  s.receivedAt = move(s.receivedAt); if (s.firstResponseAt) s.firstResponseAt = move(s.firstResponseAt); s.events = [];
  for (const e of old) { const n = { ...e, at: move(e.at), prev: s.events.at(-1)?.hash ?? 'start' }; s.events.push({ ...n, hash: digest(n) }); }
  for (const d of s.decisions) d.at = move(d.at);
  if (s.draft?.at) s.draft.at = move(s.draft.at);
  return s;
}
