// Delete one company from every store, with a lineage record and verification.
// Usage:
//   npx tsx scripts/delete-company.ts --company <id> --requested-by <role> --dry-run
//   npx tsx scripts/delete-company.ts --company <id> --requested-by <role> --confirm
// --dry-run uses the made-up in-memory world (it shows the lineage, it deletes nothing real).
// --confirm needs the deployment adapters (Neon, R2, Durable Objects) configured.

import { deleteCompany, memoryDeletionWorld, memoryLineageStore, type DeletionTarget } from "../src/deletion/deletion.js";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function deploymentTargets(): Promise<DeletionTarget[]> {
  if (!process.env.DATABASE_URL || !process.env.RECEIPTS_BUCKET) {
    throw new Error("Configure DATABASE_URL (Neon) and RECEIPTS_BUCKET (R2) first; see docs/stores.md and docs/deletion.md.");
  }
  throw new Error("The deployed deletion adapters are not built in this fork yet: build them from docs/stores.md, then run this with --confirm.");
}

async function main(): Promise<void> {
  const company = arg("company");
  const requestedBy = arg("requested-by") ?? "unknown";
  const dryRun = process.argv.includes("--dry-run");
  const confirm = process.argv.includes("--confirm");
  if (!company || (!dryRun && !confirm)) {
    console.error("Usage: --company <id> --requested-by <role> (--dry-run | --confirm)");
    process.exit(1);
  }

  let targets: DeletionTarget[];
  if (dryRun) {
    const world = memoryDeletionWorld();
    world.seed(company);
    world.seed("another-made-up-company");
    targets = world.targets;
  } else {
    targets = await deploymentTargets();
  }

  const lineage = memoryLineageStore();
  const record = await deleteCompany(company, {
    targets,
    lineage,
    requestedBy,
    now: () => new Date(),
    kept: [
      { store: "Messaging platform copies", reason: "the messaging platform keeps its own copies under its terms" },
      { store: "AI Gateway logs", reason: "kept by the gateway's retention setting (§ docs/deletion.md)" },
      { store: "Records the law requires", reason: "books and audit records for the period the law sets" },
    ],
  });
  console.log(JSON.stringify(record, null, 2));
  if (!record.complete) {
    console.error("INCOMPLETE: a store still holds data. Read the record above before saying the deletion is done.");
    process.exit(2);
  }
}

await main();
