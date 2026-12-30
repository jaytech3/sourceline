import { extractText, getDocumentProxy } from 'unpdf';
import readExcel from 'read-excel-file/node';

export type Parsed = { name: string; kind: 'pdf' | 'sheet' | 'email'; pages: string[]; sheets: { name: string; rows: (string | number | null)[][] }[]; bytes?: Uint8Array };
export const LIMITS = { files: 10, bytes: 4_000_000, pages: 60, rows: 2000 };

export async function parseFile(name: string, bytes: Uint8Array): Promise<Parsed> {
  if (/\.pdf$/i.test(name)) {
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    if (pdf.numPages > LIMITS.pages) throw new Error(`${name} has ${pdf.numPages} pages. The limit is ${LIMITS.pages}.`);
    const { text } = await extractText(pdf, { mergePages: false });
    return { name, kind: 'pdf', pages: text as string[], sheets: [], bytes };
  }
  if (/\.xlsx$/i.test(name)) {
    const sheets = (await readExcel(Buffer.from(bytes))) as unknown as { sheet: string; data: unknown[][] }[];
    return {
      name, kind: 'sheet', pages: [],
      sheets: sheets.map((s) => ({ name: s.sheet, rows: s.data.slice(0, LIMITS.rows).map((r) => r.map((c) => (c instanceof Date ? c.toISOString().slice(0, 10) : typeof c === 'number' ? c : c == null ? null : String(c)))) })),
    };
  }
  throw new Error(`${name} is not a PDF or .xlsx file.`);
}
export const parseEmail = (body: string): Parsed => ({ name: 'Email', kind: 'email', pages: [body], sheets: [] });
export const isScan = (p: Parsed) => p.kind === 'pdf' && p.pages.join('').replace(/\s/g, '').length < 40;
