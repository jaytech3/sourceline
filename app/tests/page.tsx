'use client';
import { time, usd, REC } from '@/components/bits';
import { useApp } from '@/components/shell';
export default function Tests() {
  const { tests: t } = useApp();
  if (!t) return <main><h1>Agent tests</h1><p className="soft" style={{ marginTop: 10 }}>The agents have not been tested on this version yet.</p></main>;
  const names = [...new Set<string>(t.rows.flatMap((r: any) => Object.keys(r.pass)))], n = (k: string) => { const x = t.rows.filter((r: any) => k in r.pass); return [x.filter((r: any) => r.pass[k]).length, x.length]; };
  const sum = (k: string) => t.rows.reduce((a: number, r: any) => a + r[k], 0), failed = t.rows.flatMap((r: any) => Object.entries(r.pass).filter(([, v]) => !v).map(([k]) => ({ r, k })));
  return <main style={{ maxWidth: 1000 }}><h1>Agent tests</h1><p className="soft" style={{ margin: '5px 0 26px', maxWidth: '70ch' }}>Before each release the real agents prepare {t.rows.length} submissions with known answers. If any insured value is wrong, the release stops. Last run {time(t.at)}, with {[...new Set(Object.values(t.models))].join(' and ')}.</p>
    <table><thead><tr><th>What was checked</th><th className="num">Correct</th></tr></thead><tbody>{names.map((k) => { const [a, b] = n(k); return <tr key={k}><td>{k}</td><td className={`num ${a === b ? 'pass' : 'exception'}`}><b>{a} of {b}</b></td></tr>; })}<tr><td>Values confirmed on the page or in the cell they cite</td><td className="num"><b>{sum('sourced').toLocaleString()} of {sum('values').toLocaleString()}</b></td></tr></tbody></table>
    {failed.length > 0 && <><h2 style={{ marginTop: 28 }}>What went wrong</h2><ul>{failed.map(({ r, k }: any) => <li key={r.id + k}>{r.insured}: {k.toLowerCase()}</li>)}</ul></>}
    <h2 style={{ marginTop: 28 }}>Each submission</h2><div className="scroll"><table className="small"><thead><tr><th>Submission</th><th className="num">Correct value</th><th className="num">Agents’ value</th><th>Recommendation</th><th className="num">Checks passed</th><th className="num">Agent time</th></tr></thead><tbody>{t.rows.map((r: any) => <tr key={r.id}><td>{r.insured}</td><td className="num">{usd(r.want.tiv)}</td><td className="num">{r.got ? usd(r.got.value) : 'Failed'}</td><td>{r.got && REC[r.got.recommendation as keyof typeof REC]}</td><td className="num">{Object.values(r.pass).filter(Boolean).length} of {Object.keys(r.pass).length}</td><td className="num">{r.seconds} s</td></tr>)}</tbody></table></div>
    <p className="soft small" style={{ marginTop: 20, maxWidth: '70ch' }}>These are made-up submissions written for this demo, so real files will be harder. Before go-live, the same test should run on past Tarnfield submissions with known outcomes.</p></main>;
}
