'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ago, day, next, usd } from '@/components/bits';
import { useApp } from '@/components/shell';
import { openPoints } from '@/lib/assemble';
import { canDecide, canPrepare, LEVEL_NAME } from '@/lib/people';
import type { Submission } from '@/lib/types';
export default function Inbox() {
  const { ws, me, run, live, runError } = useApp(), router = useRouter(), [tab, setTab] = useState('mine');
  const mine = (s: Submission) => {
    if (s.status === 'decided') return s.draft?.status === 'draft' && me.role === 'assistant' && !s.example; if (s.status === 'waiting') return false;
    if (canDecide(me.role)) return s.status === 'prepared' && s.assignedTo === me.role && s.assessment?.recommendation !== 'ask_broker';
    if (me.role === 'assistant') return s.status !== 'prepared' || s.draft?.status === 'draft' || openPoints(s.case).length > 0;
    return true;
  };
  const views: [string, string, (s: Submission) => boolean | undefined][] = [['mine', 'For me', mine], ['open', 'All open', (s) => s.status !== 'decided'], ['waiting', 'Waiting for the broker', (s) => s.status === 'waiting'], ['decided', 'Decided', (s) => s.status === 'decided']];
  // Best use of an underwriter's time first: ready to quote, then referrals, then the rest, oldest first.
  const weight = (s: Submission) => (s.status !== 'prepared' ? 3 : { quote: 0, refer: 1, ask_broker: 2, decline: 2 }[s.assessment!.recommendation]);
  const rows = ws.submissions.filter(views.find((v) => v[0] === tab)![2]).sort((a, b) => weight(a) - weight(b) || a.receivedAt.localeCompare(b.receivedAt)), fresh = ws.submissions.filter((s) => s.status === 'new').length;
  return <main><div className="row between"><div><h1>Inbox</h1><p className="soft" style={{ marginTop: 5 }}>{fresh ? `${fresh} new ${fresh === 1 ? 'submission' : 'submissions'} to prepare. ` : ''}Submissions worth quoting come first, then the oldest.</p></div>{canPrepare(me.role) && <Link className="btn" href="/new">Add a submission</Link>}</div>
    <div className="tabs">{views.map(([k, t, f]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{t} {ws.submissions.filter(f).length}</button>)}</div>
    {rows.length ? <div className="scroll"><table className="inbox"><thead><tr><th>Submission</th><th className="num">Insured value</th><th>Starts</th><th>Next</th><th>With</th><th>First response</th></tr></thead><tbody>{rows.map((s) => <tr key={s.id} className="open" onClick={(e) => { if (!(e.target as HTMLElement).closest('a,button')) router.push(`/s/${s.id}`); }}>
      <td><Link href={`/s/${s.id}`}>{s.insured}</Link><div className="small soft">{s.broker}, {s.files.length} files</div></td><td className="num">{usd(s.case?.insuredValue)}</td><td style={{ whiteSpace: 'nowrap' }}>{day(s.case?.facts.find((f) => f.key === 'effectiveDate')?.cell.v)}</td>
      <td style={{ maxWidth: 330 }}>{live[s.id] ? <span className="work">{live[s.id].at(-1)?.what ?? 'Starting…'}</span> : s.status === 'new' && canPrepare(me.role) ? <button onClick={() => run(s.id)}>Prepare</button> : next(s)}{runError[s.id] && <div className="err small" role="alert">{runError[s.id]}</div>}</td>
      <td>{s.status === 'prepared' ? (s.assessment?.recommendation === 'ask_broker' ? 'Assistant' : LEVEL_NAME[s.assignedTo]) : ''}</td><td style={{ whiteSpace: 'nowrap' }}>{s.firstResponseAt ? <span className="pass">Sent</span> : s.status === 'decided' ? 'Email to send' : `Waiting ${ago(s.receivedAt)}`}</td></tr>)}</tbody></table></div>
      : <p className="soft" style={{ padding: '34px 0' }}>Nothing here right now.{tab === 'mine' ? ' Choose All open to see the rest.' : ''}</p>}
  </main>;
}
