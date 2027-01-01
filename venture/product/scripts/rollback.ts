// Why: in trouble, going back must be one line. Run: npm run rollback -- staging | production     (--dry-run only says what it would do)
// It doesn't take back a migration, or what Pi has written: docs/runbook.md, chapter 5.
import { cf, must, placeFrom, workerOf } from "./cf.ts";

const { name } = workerOf(placeFrom(process.argv[2]));
type Deployment = { created_on: string; versions: { version_id: string; percentage: number }[] };
const said = JSON.parse(must(["workers", "deployments", "list", "--worker", name]).answer);
const all = ((said.result ?? said).deployments ?? said) as Deployment[];
const [now, ...older] = all.toSorted((a, b) => b.created_on.localeCompare(a.created_on)).map((d) => ({ at: d.created_on, id: d.versions.length === 1 ? d.versions[0]!.version_id : null }));
const back = older.find((d) => d.id && d.id !== now?.id);
if (!back) throw new Error(`${name} has no earlier version to go back to`);
console.log(`${name}: from ${now!.id ?? "a mix"} (${now!.at}) back to ${back.id} (${back.at})`);
if (!process.argv.includes("--dry-run")) {
  const { ok, out } = cf(["workers", "deployments", "create", "--worker", name, "--strategy", "percentage", "--versions", JSON.stringify([{ version_id: back.id, percentage: 100 }])]);
  if (!ok) throw new Error(out);
  console.log("Done. Open /health, then read the log.");
}
