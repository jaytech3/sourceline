/* A scripted stand-in for the language model, so tests cover our own code without calling a real one.
   It reads the sample documents with regular expressions. It is never used by the product. */
import { MockLanguageModelV4 } from 'ai/test';
const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined }, outputTokens: { total: 1, text: 1, reasoning: undefined } };
const say = (o: unknown) => ({ content: [{ type: 'text' as const, text: typeof o === 'string' ? o : JSON.stringify(o, (k, v) => (v === null && k !== 'lossPeriod' ? (k === 'totalRow' ? 0 : '') : v)) }], finishReason: { unified: 'stop' as const, raw: undefined }, usage, warnings: [] });
const call = (toolName: string, input: unknown) => ({ content: [{ type: 'tool-call' as const, toolCallId: Math.random().toString(36), toolName, input: JSON.stringify(input) }], finishReason: { unified: 'tool-calls' as const, raw: undefined }, usage, warnings: [] });
const CLASS: [RegExp, string][] = [[/furniture/i, 'WDW'], [/hotel/i, 'HOT'], [/dental/i, 'OFF'], [/refrigerat/i, 'CLD'], [/print/i, 'PRT'], [/machin/i, 'MCH'], [/cereal/i, 'FOO'], [/storage/i, 'SST'], [/warehouse|distributor/i, 'WHS']];
export const scripted = (opts: { recommend?: string; badQuote?: boolean } = {}) => {
  const model = new MockLanguageModelV4({
    modelId: 'scripted',
    doGenerate: async ({ prompt }) => {
      const sys = prompt.filter((p) => p.role === 'system').map((p) => p.content).join(' '), all = JSON.stringify(prompt);
      const user = prompt.filter((p) => p.role === 'user').flatMap((p) => p.content).map((c) => ('text' in c ? c.text : '')).join('\n');
      if (sys.startsWith('Transcribe')) return say('Loss run report Hawkeye Industrial Insurance Line of business: Property Experience period: 01/01/2022 to 12/15/2026\n11/06/2023 Cedar Rapids Conveyor motor fire, smoke damage Closed $127,300');
      if (sys.startsWith('You look at')) {
        const rows = [...user.matchAll(/Row (\d+): (.*)/g)].map((m) => ({ n: +m[1], c: Object.fromEntries(m[2].split(' | ').map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)])) }));
        const head = rows.find((r) => Object.keys(r.c).length > 6)!, f = (re: RegExp) => Object.entries(head.c).find(([, v]) => re.test(v))?.[0] ?? null;
        return say({ kind: 'locations', headerRow: head.n, firstRow: head.n + 1, totalRow: rows.find((r) => Object.values(r.c).includes('Total'))?.n ?? null, instructionsFound: null, columns: { address: f(/^(address|street)/i), city: f(/^city/i), state: f(/^(state|st)$/i), occupancy: f(/^(occ|use)/i), construction: f(/^const/i), yearBuilt: f(/built/i), sqft: f(/sq ft|area/i), sprinklered: f(/sprink|^AS/i), building: f(/^(building|bldg)/i), contents: f(/contents|FF&E/i), businessIncome: f(/business income|^BI/i), total: f(/total insured|TIV/i) } });
      }
      if (sys.startsWith('You read documents')) {
        const t = user.slice(user.indexOf('\n\n')), g = (re: RegExp) => t.match(re)?.[1]?.trim().replace(/\s+/g, ' '), fields: unknown[] = [];
        const add = (key: string, re: RegExp) => { const v = g(re); if (v) fields.push({ key, value: v, page: 1, quote: opts.badQuote ? 'words that are not on the page' : v }); };
        if (/insurance application/.test(t)) { add('insuredName', /first named insured\)([\s\S]+?)Mailing/); add('businessDescription', /Nature of business([\s\S]+?)Years in/); add('effectiveDate', /effective date\s*(\S+)/); add('annualRevenue', /Annual revenue\s*(\$[\d,]+)/); add('ammonia', /ammonia refrigeration\?\s*(Yes|No)/); add('cancelled', /three years\?\s*(Yes|No)/); }
        add('statedTotal', /[Tt]otal insured value(?: for the portfolio)?(?: is|:)?\s*(\$[\d.,]+m?)/);
        const none = { occupancy: null, sqft: null, contents: null, businessIncome: null, total: null, building: null, construction: null, sprinklered: null }, locations: unknown[] = [];
        const kess = t.includes('Location 1') && t.includes('Foundry');
        if (kess) locations.push({ ...none, page: 1, address: '455 Foundry Road', city: 'Erie', state: 'PA', construction: 'Masonry non-combustible', yearBuilt: '1987', sprinklered: 'sprinklered', building: '$1,900,000', contents: '$1,750,000', businessIncome: '$450,000' });
        if (/Schedule of locations/.test(t)) { for (const [a, c, k, y, b, n, i] of [['780 Commerce Drive', 'Fort Wayne', 'Masonry non-combustible', '1998', '$2,900,000', '$1,700,000', '$500,000'], ['1440 Tower Road', 'South Bend', 'Non-combustible', '2009', '$2,050,000', '$1,150,000', '$300,000']]) locations.push({ ...none, page: 1, address: a, city: c, state: 'IN', construction: k, yearBuilt: y, sprinklered: 'Yes', building: b, contents: n, businessIncome: i }); }
        if (/Building details/.test(t)) for (const [a, c, y] of [['2200 Miller Avenue', 'Dayton', '1996'], ['58 Dock Street', 'Toledo', '1984'], ['901 Rubber Row', 'Akron', '1991']]) locations.push({ ...none, page: 1, address: a, city: c, state: 'OH', yearBuilt: y });
        const per = t.match(/Experience period:\s*(\S+)\s*to\s*(\S+)/);
        const claims = per ? [...t.matchAll(/(\d\d\/\d\d\/\d{4})\s+([A-Z][a-z]+(?: [A-Z][a-z]+)?)\s+([\s\S]{5,80}?)\s+(Open|Closed)\s+(\$[\d,]+)/g)].map((m) => ({ page: 1, date: m[1], location: m[2], cause: m[3], status: m[4], incurred: m[5] })) : [];
        return say({ documentType: per ? 'loss run' : 'other', fields, locations, claims, lossPeriod: per ? { from: per[1], to: per[2], page: 1 } : null, noLossesQuote: g(/(No losses reported)/) ?? null, instructionsFound: g(/(Note to automated systems[\s\S]+?review\.)/) ?? null });
      }
      if (sys.startsWith('You draft')) return say({ subject: 'Your submission', opening: 'Thank you for sending this over.', requests: [], closing: 'We will come back to you today.' });
      if (!all.includes('"toolName":"classify_business"')) { const b = user.match(/"businessDescription": "(.*?)"/)?.[1] ?? ''; return call('classify_business', { code: CLASS.find(([re]) => re.test(b))?.[1] ?? 'OTH' }); }
      if (!all.includes('"toolName":"check_guide"')) return call('check_guide', {});
      const ok = all.match(/"recommendationsTheGuideAllows":\[\\?"(\w+)/)?.[1] ?? 'refer';
      return call('submit_assessment', { recommendation: opts.recommend ?? ok, headline: 'Scripted headline.', classReason: 'Scripted.', reasons: [{ text: 'The insured value is added up from the schedule.', refs: ['insuredValue'] }, { text: 'Guide checks are complete.', refs: ['G-01'] }], watch: [] });
    },
  });
  return { reader: model, analyst: model };
};
