'use client';
import { useRouter } from 'next/navigation';
import { Form } from '@/components/bits';
import { useApp } from '@/components/shell';
export default function New() {
  const { reload, run } = useApp(), router = useRouter();
  return <main style={{ maxWidth: 640 }}><h1>Add a submission</h1><p className="soft" style={{ margin: '8px 0 24px' }}>Use your own files to see the agents work on something they have not met. Please use made-up data: files are read by Anthropic’s Claude.</p>
    <Form submit="Add and prepare" go={async (f) => { const r = await fetch('/api/upload', { method: 'POST', body: f }), j = await r.json().catch(() => ({ error: 'The files are too large. The limit is 4 MB.' })); if (j.error) return j.error; await reload(); run(j.id); router.push(`/s/${j.id}`); return null; }}>
      <div className="stack"><label>Files, PDF or .xlsx, up to 4 MB in total<input type="file" name="files" multiple accept=".pdf,.xlsx" required /></label><label>Email subject<input name="subject" required placeholder="New submission: Harbor Tool Supply" /></label><label>Broker<input name="broker" required /></label><label>Contact at the broker<input name="contact" required /></label><label>Email text<textarea name="body" rows={5} /></label></div></Form></main>;
}
