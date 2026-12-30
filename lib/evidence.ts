import type { Cell, Src } from './types';
import { squash, toDate, toNumber } from './values';

/**
 * The rule behind the product: a value the model returns is kept only if the exact words it cites
 * are on the page it cites, and the value can be read from those words. Anything else is marked
 * unverified and goes to a person. Spaces and punctuation are ignored because PDF text wraps.
 */
export function check(kind: 'text' | 'number' | 'date', raw: string | null | undefined, quote: string | null | undefined, page: number, pages: string[], src: Src): Cell {
  if (raw == null || raw === '') return { v: null, ok: false };
  const v = kind === 'number' ? toNumber(raw) : kind === 'date' ? toDate(raw) : raw.trim();
  const words = quote || raw;
  const found = (p: number) => pages[p - 1] !== undefined && squash(words).length > 0 && squash(pages[p - 1]).includes(squash(words));
  const at = found(page) ? page : pages.findIndex((_, i) => found(i + 1)) + 1;
  let ok = at > 0 && v !== null;
  if (ok && kind === 'number') ok = numbersIn(words).includes(v as number);
  if (ok && kind === 'date') ok = toDate(words) === v;
  return { v, raw, ok, src: { ...src, page: at || page, quote: words } };
}
const numbersIn = (s: string) => [...s.matchAll(/\d[\d,]*(?:\.\d+)?\s*(?:million|thousand|mm|m|k)?\b/gi)].map((m) => toNumber(m[0]));
