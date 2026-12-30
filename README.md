# Sourceline

Submission intake and underwriting triage for Tarnfield Commercial Insurance, a fictional insurer.

Agents read what a broker sends, check it against the appetite guide and prepare it for an underwriter. A person makes every decision. Every figure on screen opens the exact place in the broker's document that it came from.

## Why it is built this way

Tarnfield's underwriters stopped using an extraction tool last year because they could not see where a figure came from, and a wrong insured value is their most serious error. That shaped four choices.

1. **Nothing is trusted without its source.** The reader must cite the exact words behind each value. Code then looks for those words on that page and checks the value can be read from them. If not, the value is flagged for a person. See `lib/evidence.ts`.
2. **The model never writes an insured value from a spreadsheet.** It says which column is which. Code reads every row and adds them up, then compares the sum with the total the broker states. See `mapSheets` in `lib/agents.ts` and `lib/assemble.ts`.
3. **The guide decides what may be recommended.** Rules and authority limits are plain code. If the agent recommends something the guide does not allow, the guide's answer is used and the record says so. See `lib/guide.ts`.
4. **Agents cannot act.** They have no way to decide, send an email or write to the policy system. Those need a signed-in person with the right authority, checked on the server. See `lib/actions.ts`.

## The agents

| Agent | Job | Kept in check by |
|---|---|---|
| Reader | Reads each application, loss run, letter and email. Transcribes scans first | Source check on every value. Scans always need a person to compare |
| Schedule mapper | Finds the columns in a schedule, whatever the headings | Each row must add up to its own total, and the sum is compared with the stated total |
| Underwriting analyst | Classifies the business, runs the guide checks, opens documents it wants to look at, writes the recommendation | Uses tools in a loop of up to 10 steps. Can only choose from what the guide allows |
| Writer | Drafts the email to the broker | Code adds any missing item it forgot, and replaces the text if it mentions another broker, our rules or who must approve. A person approves every email |

Text inside a document is treated as evidence, never as an instruction. One sample contains planted text telling automated systems to approve it. The agents flag it.

## How it is tested

- `npm test` covers our own code with a scripted stand-in for the model: totals, gaps, guide rules, authority, the record, broker replies and corrections.
- `npm run build` runs the real agents on ten sample submissions with a known answer for each (`scripts/bake.ts`). **If any insured value is wrong the build fails, so that version is never released.** Results are on the Agent tests page.

The samples were written for this project. Real files will be harder, so the same test should run on past Tarnfield submissions before go-live.

## Assumptions

Confirmed by the client:

- Underwriters quote up to $10 million insured value, senior underwriters up to $50 million, then the Chief Underwriting Officer. Any exception to the guide is referred, whatever its size.
- The policy system has an API to create and read records. Email is Microsoft 365. A person approves anything sent to a broker.
- About 45 minutes of assistant time per submission, four in ten arrive incomplete, and about a third are quoted.

Ours, because the client asked us to propose them:

- **Appetite guide.** The business types, states, construction, age, claims and sprinkler limits are ours. They live in one place and can be changed in the app with a second person's approval.
- **Exceptions** go to a senior underwriter at least. Any underwriter may decline. Only writing an exception needs higher authority.
- **Not accepted means decline now.** If the business type or state is not accepted, we recommend declining even when documents are missing, so nobody chases papers for business Tarnfield does not want.
- **Required information:** insured, business, start date, address and values for each location, year built, construction and five years of claims history. A loss run covering 4.5 years or more counts, because the current year is part-way through.
- **Policy system updates.** The client could not confirm that records can be updated, so the product only creates and reads.
- **Same business from two brokers** is referred, and the first broker to send it is shown.
- **Records** are never deleted by the product. Tarnfield still needs to set how long to keep them.
- **Guide changes** are proposed by operations or an underwriting leader and approved by the Chief Underwriting Officer or Compliance, never by the person who proposed them.

## Stand-ins and limits

- The inbox, the policy system and sign-in are stand-ins. Choosing a role replaces Microsoft 365 sign-in. No real email is sent.
- Each visitor gets a private copy of the data. Two decisions in it are examples and are labelled.
- It reads PDF and .xlsx. Old .xls files, Word files and photos are not supported yet.
- The entries in a record are linked by fingerprints, so an edit to one shows. In production they should also go to storage that cannot be overwritten.
- Limits: 10 files and 4 MB for each submission, 60 pages for each PDF, 2,000 rows for each sheet, 40 agent runs for each visitor.

## Run it

Needs Node 22 or later.

1. `npm install`
2. Create a file called `.env.local` in this folder with one line: `ANTHROPIC_API_KEY=your-key`
3. `npm run dev`, then open http://localhost:3000

Without a key the app runs but the agents do not. Set `READER_MODEL` or `ANALYST_MODEL` to change models. To prepare and score the samples locally, run `npx tsx --env-file=.env.local scripts/bake.ts`. `npm run samples` rebuilds the sample files and needs Python with reportlab, openpyxl and Pillow, and poppler.

On Vercel, add `ANTHROPIC_API_KEY` and connect a private Blob store. Without a store, data is kept in a local `.data` folder.

## Where things are

`lib/agents.ts` agents and their instructions. `lib/evidence.ts` source check. `lib/assemble.ts` totals, conflicts and gaps. `lib/guide.ts` appetite rules. `lib/actions.ts` what people can do. `lib/audit.ts` the record. `lib/store.ts` storage. `app/` screens and API.
