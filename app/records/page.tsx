'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { time, usd } from '@/components/bits';
import { useApp } from '@/components/shell';
import { LEVEL_NAME } from '@/lib/people';
export default function Records() {
  const { ws } = useApp(), router = useRouter(), rows = ws.submissions.flatMap((s) => s.decisions.map((d) => ({ s, d }))).sort((a, b) => b.d.at.localeCompare(a.d.at));
  return <main><div className="row between"><div><h1>Records</h1><p className="soft" style={{ marginTop: 5 }}>What was known, what was recommended, who decided and why, for every decision.</p></div>{rows.length > 0 && <button onClick={() => router.push(`/records/${rows[Math.floor(Math.random() * rows.length)].s.id}`)}>Pick one at random</button>}</div>
    {rows.length ? <div className="scroll" style={{ marginTop: 22 }}><table><thead><tr><th>Submission</th><th>Decision</th><th>Decided by</th><th>Reason</th><th>Followed the recommendation</th><th className="num">Insured value</th></tr></thead><tbody>{rows.map(({ s, d }, i) => <tr key={i}><td><Link href={`/records/${s.id}`}>{s.insured}</Link><div className="small soft">{s.ref}{s.example ? ', example decision' : ''}</div></td><td>{d.outcome === 'refer' ? `Referred to ${LEVEL_NAME[d.referTo!]}` : d.outcome === 'quote' ? 'Quote' : 'Decline'}</td><td>{d.by}<div className="small soft">{time(d.at)}</div></td><td style={{ maxWidth: 320 }}>{d.reason}</td><td>{d.followed ? 'Yes' : <b>No</b>}</td><td className="num">{usd((d.snapshot as any).insuredValue)}</td></tr>)}</tbody></table></div> : <p className="soft" style={{ padding: '34px 0' }}>No decisions yet.</p>}</main>;
}
