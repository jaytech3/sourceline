import type { Level, Role } from './types';
export const PEOPLE: { id: string; name: string; role: Role; title: string; does: string }[] = [
  { id: 'priya', name: 'Priya Nair', role: 'assistant', title: 'Underwriting assistant', does: 'Checks what the agents read and sends requests to brokers' },
  { id: 'marcus', name: 'Marcus Bell', role: 'underwriter', title: 'Underwriter', does: 'Decides up to $10 million insured value' },
  { id: 'elena', name: 'Elena Ortiz', role: 'senior', title: 'Senior underwriter', does: 'Decides up to $50 million, and exceptions to the guide' },
  { id: 'robert', name: 'Robert Haines', role: 'cuo', title: 'Chief Underwriting Officer', does: 'Decides above $50 million and approves guide changes' },
  { id: 'dana', name: 'Dana Whitfield', role: 'operations', title: 'Head of Underwriting Operations', does: 'Proposes changes to the appetite guide' },
  { id: 'grace', name: 'Grace Lin', role: 'compliance', title: 'Compliance lead', does: 'Reviews the record of any decision and the agent tests' },
];
export const person = (id?: string) => PEOPLE.find((p) => p.id === id);
export const RANK: Record<Level, number> = { underwriter: 1, senior: 2, cuo: 3 };
export const LEVEL_NAME: Record<Level, string> = { underwriter: 'Underwriter', senior: 'Senior underwriter', cuo: 'Chief Underwriting Officer' };
export const canDecide = (r: Role): r is Level => r in RANK;
export const canPrepare = (r: Role) => r === 'assistant' || canDecide(r);
