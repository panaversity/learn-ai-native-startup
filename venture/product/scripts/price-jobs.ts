// The fifty-job cost measurement, ready to run against the deployed worker.
// It refuses without a real deployment and token: it never substitutes a fake for
// a measurement, and it writes nothing into docs/cost-report.md itself.
//
//   $env:LEDGER_URL = "https://ledger-desk-pi-staging.learn-mcp-step-14.workers.dev"
//   $env:LEDGER_TOKEN = "demo-a-owner"
//   node --experimental-strip-types scripts/price-jobs.ts
//
// Each job is a made-up shop-month message of one kind; usage comes from the
// worker's own /usage (Pi's UsageDoc), never from a guess.

const JOBS = 50;

const BASE_URL = process.env.LEDGER_URL;
const TOKEN = process.env.LEDGER_TOKEN;
const CONVERSATION = process.env.LEDGER_CONVERSATION ?? "cost-run";
const COMPANY = process.env.LEDGER_COMPANY ?? "company-a";

if (!BASE_URL || !TOKEN) {
  console.error("No deployment: set LEDGER_URL and LEDGER_TOKEN (see deploy/workerd-test and wrangler.pi.jsonc). Refusing to fake a measurement.");
  process.exit(2);
}

const KINDS = [
  { kind: "categorize", text: "Categorize this month's shop expenses from the attached list." },
  { kind: "match bank lines", text: "Match these bank lines to the shop's transactions." },
  { kind: "answer owner questions", text: "How much did the shop spend on supplies last month?" },
  { kind: "prepare the close", text: "Prepare November's close and list what is missing." },
] as const;

type Usage = { models: Record<string, { input: number; output: number; totalTokens: number; cost: { total: number } }>; tools: Record<string, unknown> };

const headers = { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" };
const url = (path: string) => `${BASE_URL}${path}?company=${COMPANY}&conversation=${CONVERSATION}`;

async function usage(): Promise<Usage> {
  const response = await fetch(url("/usage"), { headers });
  if (!response.ok) throw new Error(`usage failed: ${response.status}`);
  return (await response.json()) as Usage;
}

function totals(u: Usage) {
  let tokens = 0;
  let cost = 0;
  for (const model of Object.values(u.models)) {
    tokens += model.totalTokens;
    cost += model.cost.total;
  }
  return { tokens, cost };
}

const before = totals(await usage());
const perKind = new Map<string, { jobs: number; tokens: number; cost: number }>();
const started = new Date().toISOString();

for (let i = 0; i < JOBS; i++) {
  const job = KINDS[i % KINDS.length];
  const at = totals(await usage());
  const response = await fetch(url("/message"), {
    method: "POST",
    headers,
    body: JSON.stringify({ text: job.text, messageId: `cost-${started}-${i}`, receipt: { name: "statement.txt", content: `made-up statement for job ${i}` } }),
  });
  if (!response.ok) throw new Error(`job ${i} failed: ${response.status} ${await response.text()}`);

  // Wait until the worker is idle again: usage changed, then stopped moving.
  let last = at;
  const deadline = Date.now() + 120_000;
  for (;;) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const now = totals(await usage());
    if (now.tokens > at.tokens && now.tokens === last.tokens) break;
    last = now;
    if (Date.now() > deadline) throw new Error(`job ${i} did not finish in time`);
  }
  const after = totals(await usage());
  const row = perKind.get(job.kind) ?? { jobs: 0, tokens: 0, cost: 0 };
  row.jobs += 1;
  row.tokens += after.tokens - at.tokens;
  row.cost += after.cost - at.cost;
  perKind.set(job.kind, row);
}

const after = totals(await usage());
console.log(`jobs: ${JOBS}, measured ${started}`);
console.log(`environment: ${BASE_URL}, company ${COMPANY}, conversation ${CONVERSATION}`);
for (const [kind, row] of perKind) {
  console.log(`${kind}: ${row.jobs} jobs, ${row.tokens} tokens, $${row.cost.toFixed(6)} ($${(row.cost / row.jobs).toFixed(6)} per job)`);
}
console.log(`total: ${after.tokens - before.tokens} tokens, $${(after.cost - before.cost).toFixed(6)}`);
console.log("Copy these into docs/cost-report.md and the cost model only after checking them against the deployment's logs.");
