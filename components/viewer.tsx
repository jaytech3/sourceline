'use client';
import { useEffect, useRef, useState } from 'react';
import type { Src, Submission } from '@/lib/types';
import { colName, squash } from '@/lib/values';

/** Shows the broker's own document and marks the exact words or cell a figure came from. */
export function Viewer({ sub, src, pick }: { sub: Submission; src: Src; pick: (s: Src) => void }) {
  const files = ['Email', ...sub.files.map((f) => f.name)], kind = src.doc === 'Email' ? 'email' : /\.xlsx$/i.test(src.doc) ? 'sheet' : 'pdf', url = `/api/doc?id=${sub.id}&file=${encodeURIComponent(src.doc)}`;
  return <aside className="view" id="source" aria-label="Source document"><header><select aria-label="Document" value={src.doc} onChange={(e) => pick({ doc: e.target.value })}>{files.map((f) => <option key={f}>{f}</option>)}</select>
    <p className="small soft" style={{ marginTop: 6 }}>{src.scan ? 'This is a scan, so nothing can be marked. Compare it by eye.' : src.cell ? `Cell ${src.cell}, sheet ${src.sheet}` : src.quote ? `Page ${src.page ?? 1}: “${src.quote}”` : 'Click any highlighted figure to see where it came from.'}</p></header>
    <div className="page">{kind === 'email' ? <Email sub={sub} src={src} /> : kind === 'sheet' ? <Sheet key={url} url={url} src={src} /> : <Pdf key={url} url={url} src={src} />}</div></aside>;
}
function Email({ sub, src }: { sub: Submission; src: Src }) {
  const i = src.quote ? sub.body.toLowerCase().indexOf(src.quote.toLowerCase()) : -1;
  return <div className="mail"><b>{sub.subject}</b>{`\nFrom ${sub.brokerContact}, ${sub.broker}\n\n`}{i < 0 ? sub.body : <>{sub.body.slice(0, i)}<mark>{sub.body.slice(i, i + src.quote!.length)}</mark>{sub.body.slice(i + src.quote!.length)}</>}</div>;
}
function Sheet({ url, src }: { url: string; src: Src }) {
  const [d, set] = useState<any>(null), hit = useRef<HTMLTableCellElement>(null);
  useEffect(() => { fetch(url).then((r) => r.json()).then(set).catch(() => set({ error: 'The spreadsheet could not be opened.' })); }, [url]);
  useEffect(() => { hit.current?.scrollIntoView({ block: 'center', inline: 'center' }); }, [d, src.cell]);
  if (!d) return <p className="soft work">Opening…</p>; if (d.error) return <p className="err">{d.error}</p>;
  return d.sheets.map((s: any) => { const w = Math.max(...s.rows.map((r: unknown[]) => r.length)); return <table className="xl" key={s.name}><thead><tr><th />{[...Array(w).keys()].map((i) => <th key={i}>{colName(i)}</th>)}</tr></thead><tbody>{s.rows.map((r: unknown[], y: number) => <tr key={y}><th>{y + 1}</th>{[...Array(w).keys()].map((x) => { const on = src.cell === `${colName(x)}${y + 1}` && (!src.sheet || src.sheet === s.name), v = r[x]; return <td key={x} ref={on ? hit : undefined} className={on ? 'hit' : ''} style={typeof v === 'number' ? { textAlign: 'right' } : undefined}>{typeof v === 'number' && v > 9999 ? v.toLocaleString('en-US') : (v as string)}</td>; })}</tr>)}</tbody></table>; });
}
type Pg = { n: number; w: number; h: number; items: { t: string; x: number; y: number; w: number; h: number }[]; draw: (c: HTMLCanvasElement) => void };
function Pdf({ url, src }: { url: string; src: Src }) {
  const [pages, set] = useState<Pg[] | null>(null), [bad, setBad] = useState('');
  useEffect(() => {
    let live = true, doc: any;
    (async () => {
      const lib = await import('pdfjs-dist'); lib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      const r = await fetch(url); if (!r.ok) throw new Error(); doc = await lib.getDocument({ data: new Uint8Array(await r.arrayBuffer()) }).promise; const out: Pg[] = [];
      for (let n = 1; n <= doc.numPages; n++) { const p = await doc.getPage(n), v = p.getViewport({ scale: 1 }), t = await p.getTextContent();
        out.push({ n, w: v.width, h: v.height, items: t.items.filter((i: any) => i.str).map((i: any) => { const m = lib.Util.transform(v.transform, i.transform); return { t: i.str, x: m[4], y: m[5] - i.height, w: i.width, h: i.height * 1.25 }; }), draw: (c) => { const s = p.getViewport({ scale: 2 }); c.width = s.width; c.height = s.height; p.render({ canvas: c, viewport: s }).promise.catch(() => {}); } }); }
      if (live) set(out);
    })().catch(() => live && setBad('The document could not be opened.'));
    return () => { live = false; doc?.loadingTask?.destroy?.(); };
  }, [url]);
  if (bad) return <p className="err">{bad}</p>; if (!pages) return <p className="soft work">Opening…</p>;
  return pages.map((p) => <Page key={p.n} p={p} quote={!src.scan && (src.page ?? 1) === p.n ? src.quote : undefined} />);
}
function Page({ p, quote }: { p: Pg; quote?: string }) {
  const cv = useRef<HTMLCanvasElement>(null), first = useRef<HTMLDivElement>(null);
  useEffect(() => { if (cv.current) p.draw(cv.current); }, [p]);
  useEffect(() => { first.current?.scrollIntoView({ block: 'center' }); }, [quote]);
  const boxes = quote ? find(p, quote) : [];
  return <div className="sheetpage"><canvas ref={cv} aria-label={`Page ${p.n}`} />{boxes.map((b, i) => <div key={i} ref={i ? undefined : first} className="hl" style={{ left: `${(b.x / p.w) * 100}%`, top: `${(b.y / p.h) * 100}%`, width: `${(b.w / p.w) * 100}%`, height: `${(b.h / p.h) * 100}%` }} />)}</div>;
}
function find(p: Pg, quote: string) {
  const at: { i: number; c: number }[] = []; let all = '';
  p.items.forEach((it, i) => [...it.t].forEach((ch, c) => { const q = squash(ch); if (q) { all += q; at.push({ i, c }); } }));
  const q = squash(quote), start = q ? all.indexOf(q) : -1; if (start < 0) return [];
  const span = new Map<number, [number, number]>();
  for (let k = start; k < start + q.length; k++) { const { i, c } = at[k], s = span.get(i); span.set(i, s ? [s[0], c] : [c, c]); }
  return [...span].map(([i, [a, b]]) => { const it = p.items[i], u = it.w / it.t.length; return { x: it.x + a * u - 1, y: it.y, w: (b - a + 1) * u + 2, h: it.h }; });
}
