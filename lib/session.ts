import { cookies } from 'next/headers';
import { person } from './people';
export async function session() { const c = await cookies(); return { ws: c.get('ws')?.value, me: person(c.get('who')?.value) }; }
export const fail = (message: string, status = 400) => Response.json({ error: message }, { status });
export class Refused extends Error {}
export const failFrom = (e: unknown) => { if (!(e instanceof Refused)) console.error(e); return fail(e instanceof Error ? e.message : 'Something went wrong', e instanceof Refused ? 409 : 500); };
