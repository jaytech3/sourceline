'use client';
import Link from 'next/link';
import { use } from 'react';
import { day, time, usd, REC } from '@/components/bits';
import { useApp } from '@/components/shell';
import { locTotal } from '@/lib/guide';
import type { Cell } from '@/lib/types';
const where = (c?: Cell) => (!c || c.v == null ? 'Not provided' : c.src?.person ? `Entered by ${c.src.person}` : c.src?.cell ? `${c.src.doc}, cell ${c.src.cell}` : c.src?.doc ? `${c.src.doc}, page ${c.src.page}${c.src.scan ? ', scan' : ''}: “${c.src.quote}”` : 'Added up from the locations');
export default function Rec({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params), { ws, intact } = useApp(), s = ws.submissions.find((x) => x.id === id);
  if (!s) return <main><h1>Record not found</h1></main>;
  const d = s.decisions.at(-1), k: any = d?.snapshot ?? (s.case && { ...s.case, assessment: s.assessment, files: s.files.map((f) => f.name), guide: { version: s.guideVersion } });
  const save = () => { const u = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `${s.ref}-record.json`; a.click(); URL.revokeObjectURL(u); };
  return <main style={{ maxWidth: 960 }}><p className="small noprint" style={{ marginBottom: 8 }}><Link href="/records">Records</Link></p><div className="row between"><div><h1>{s.insured}</h1><p className="soft" style={{ marginTop: 4 }}>{s.ref}, received {time(s.receivedAt)} from {s.broker}</p></div><div className="row noprint"><Link className="btn" href={`/s/${s.id}`}>Open submission</Link><button onClick={() => print()}>Print</button><button onClick={save}>Download</button></div></div>
    <div className={`note${intact[s.id] ? ' done' : ' bad'}`} style={{ margin: '20px 0' }}>{intact[s.id] ? `All ${s.events.length} entries are linked in order and none has been changed since it was written.` : 'An entry in this record has been changed since it was written.'}</div>
    {s.decisions.map((x, i) => <section key={i} style={{ marginBottom: 22 }}><h2>{x.outcome === 'quote' ? 'Decided to quote' : x.outcome === 'decline' ? 'Declined' : 'Referred'}</h2><p>{x.by}, {time(x.at)}. {x.followed ? 'This followed the recommendation.' : 'This differed from the recommendation.'}</p><p style={{ marginTop: 5 }}><b>Reason:</b> {x.reason}</p></section>)}
    {!d && <p style={{ marginBottom: 22 }}>No decision yet.</p>}
    {k && <><h2>Recommendation</h2><p>{REC[k.assessment.recommendation as keyof typeof REC]}. {k.assessment.headline}</p><ul>{k.assessment.reasons.map((r: any) => <li key={r.text}>{r.text}</li>)}</ul><p className="small soft" style={{ marginBottom: 22 }}>Appetite guide version {k.guide.version}.{k.models ? ` Models: ${[...new Set(Object.values(k.models))].join(', ')}. Agent instructions ${k.prompts}.` : ''}</p>
      <h2>Information used</h2><div className="scroll"><table className="small"><thead><tr><th>Detail</th><th>Value</th><th>Where it came from</th></tr></thead><tbody>{k.facts.map((f: any) => <tr key={f.key}><td>{f.label}</td><td>{f.key === 'insuredValue' || f.key === 'annualRevenue' ? usd(f.cell.v) : f.key === 'effectiveDate' ? day(f.cell.v) : f.cell.v}</td><td className="soft">{where(f.cell)}</td></tr>)}{k.locations.map((l: any, i: number) => <tr key={i}><td>Location {i + 1}</td><td>{l.address?.v}, {l.city?.v}. {usd(locTotal(l))}</td><td className="soft">{where(l.building)}</td></tr>)}{k.claims.map((c: any, i: number) => <tr key={i}><td>Claim {i + 1}</td><td>{day(c.date.v)}, {c.cause.v}. {usd(c.incurred.v)}</td><td className="soft">{where(c.incurred)}</td></tr>)}</tbody></table></div>
      <h2 style={{ marginTop: 26 }}>Guide checks</h2><table className="small checks"><tbody>{k.checks.map((c: any) => <tr key={c.id}><td className={c.result}>{{ pass: 'Meets', exception: 'Exception', unknown: 'Not known' }[c.result as 'pass']}</td><td>{c.rule}<div className="soft">{c.detail}</div></td></tr>)}</tbody></table></>}
    <h2 style={{ marginTop: 26 }}>Everything that happened</h2><ol className="log">{s.events.map((e) => <li key={e.hash}><b>{e.who}</b> <span className="soft small">{time(e.at)}, entry {e.hash.slice(0, 8)}</span><div>{e.text}</div></li>)}</ol></main>;
}
