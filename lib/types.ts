export type Level = 'underwriter' | 'senior' | 'cuo';
export type Role = 'assistant' | Level | 'operations' | 'compliance';
export type Outcome = 'quote' | 'decline' | 'refer';
export type Recommendation = Outcome | 'ask_broker';

/** Where a value was read. Every figure on screen carries at least one of these. */
export type Src = { doc: string; page?: number; quote?: string; sheet?: string; cell?: string; scan?: boolean; person?: string };
export type Cell = { v: string | number | null; raw?: string; src?: Src; ok: boolean };
export type LocKey = 'address' | 'city' | 'state' | 'occupancy' | 'construction' | 'yearBuilt' | 'sqft' | 'sprinklered' | 'building' | 'contents' | 'businessIncome' | 'total';
export type Location = Partial<Record<LocKey, Cell>>;
export type Claim = { date: Cell; location: Cell; cause: Cell; status: Cell; incurred: Cell };
export type FieldKey = 'insuredName' | 'businessDescription' | 'mailingAddress' | 'yearsInBusiness' | 'annualRevenue' | 'effectiveDate' | 'currentCarrier' | 'glLimit' | 'ammonia' | 'cancelled' | 'statedTotal';
export type FieldHit = { key: FieldKey; cell: Cell };

export type DocRead = {
  doc: string; type: string; scan: boolean; fields: FieldHit[]; locations: Location[]; claims: Claim[];
  period: { from: Cell; to: Cell } | null; noLosses: Cell | null; instructions: string | null; rejected: string[];
};
export type Fact = { key: FieldKey | 'insuredValue'; label: string; cell: Cell; others: Cell[]; status: 'ok' | 'conflict' | 'missing' | 'unverified' | 'person' };
export type Point = { id: string; kind: 'conflict' | 'scan' | 'unverified' | 'instructions'; title: string; detail: string; options?: { label: string; value: number | string; src?: Src }[]; cleared?: { by: string; at: string; note: string; value?: number | string } };
export type Check = { id: string; rule: string; result: 'pass' | 'exception' | 'unknown'; detail: string };
export type Missing = { key: string; label: string; detail: string };
export type Case = {
  facts: Fact[]; locations: Location[]; claims: Claim[]; claimsPeriod: string | null; insuredValue: number; incurred: number;
  points: Point[]; checks: Check[]; missing: Missing[]; allowed: Recommendation[]; valueLevel: Level; level: Level;
};
export type Assessment = { classCode: string; classReason: string; recommendation: Recommendation; headline: string; reasons: { text: string; refs: string[] }[]; watch: string[]; heldToGuide: string | null; stale?: boolean };
export type Draft = { kind: 'missing' | 'decline' | 'progress'; to: string; subject: string; body: string; status: 'draft' | 'sent'; by?: string; at?: string; edited?: boolean };
export type Step = { agent: string; what: string; model?: string; ms: number; tokensIn?: number; tokensOut?: number; ok: boolean; at: string };
export type Event = { at: string; who: string; kind: string; text: string; data?: unknown; prev: string; hash: string };
export type Override = { path: string; value: string | number; by: string; at: string; reason: string };
export type Decision = { outcome: Outcome; by: string; role: Role; at: string; reason: string; followed: boolean; referTo?: Level; snapshot: unknown };
export type Submission = {
  id: string; ref: string; broker: string; brokerContact: string; subject: string; body: string; insured: string;
  files: { name: string; url?: string; sample?: string }[]; receivedAt: string; firstResponseAt?: string;
  status: 'new' | 'working' | 'prepared' | 'waiting' | 'decided' | 'failed'; error?: string; assignedTo: Level;
  reads: DocRead[]; overrides: Override[]; cleared: Record<string, NonNullable<Point['cleared']>>;
  case?: Case; assessment?: Assessment; draft?: Draft; steps: Step[]; events: Event[]; decisions: Decision[];
  guideVersion?: number; policyRecord?: string; hasReply?: boolean; example?: boolean;
};
export type Guide = {
  version: number; effective: string; accepted: Record<string, string>; notAccepted: Record<string, string>; states: string[];
  construction: string[]; frameMax: number; minYear: number; maxClaims: number; maxIncurred: number; sprinklerOver: number; claimsYears: number;
  limits: { underwriter: number; senior: number };
};
export type GuideChange = { id: string; field: 'frameMax' | 'minYear' | 'maxClaims' | 'maxIncurred' | 'sprinklerOver'; from: number; to: number; reason: string; by: string; at: string; status: 'proposed' | 'approved' | 'rejected'; decidedBy?: string; decidedAt?: string };
export type PolicyRecord = { id: string; createdAt: string; submission: string; data: Record<string, unknown> };
export type Workspace = { id: string; createdAt: string; runs: number; submissions: Submission[]; guides: Guide[]; changes: GuideChange[]; policy: PolicyRecord[] };
