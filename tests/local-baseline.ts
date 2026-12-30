/* Local development only: prepares the samples with the scripted model so the screens have data without an API key. */
import { writeFile } from 'node:fs/promises';
import samples from '../data/samples.json';
import { GUIDE_V1 } from '../lib/guide'; import { prepare } from '../lib/pipeline'; import { fresh } from '../lib/store'; import { scripted } from './scripted-model';
const now = Date.now(), submissions = samples.map((x, i) => fresh(x, now, i)), ws = { submissions, guides: [GUIDE_V1] };
(async () => { for (const s of submissions) await prepare(ws, s, () => {}, scripted()); await writeFile('data/baseline.json', JSON.stringify({ submissions, tests: null })); })();
