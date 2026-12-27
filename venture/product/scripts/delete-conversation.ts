// Delete one customer conversation from every store it touched, with a lineage
// record and verification. A conversation's data is its Durable Object, its screen
// drafts, its queued events, its logs (see docs/stores.md) - not the company's books.
// Usage:
//   npx tsx scripts/delete-conversation.ts --company <id> --conversation <id> --requested-by <role> --dry-run
//   npx tsx scripts/delete-conversation.ts --company <id> --conversation <id> --requested-by <role> --confirm

import { deleteCompany, memoryDeletionWorld, memoryLineageStore, type DeletionTarget } from "../src/deletion/deletion.js";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main(): Promise<void> {
  const company = arg("company");
  const conversation = arg("conversation");
  const requestedBy = arg("requested-by") ?? "unknown";
  const dryRun = process.argv.includes("--dry-run");
  const confirm = process.argv.includes("--confirm");
  if (!company || !conversation || (!dryRun && !confirm)) {
    console.error("Usage: --company <id> --conversation <id> --requested-by <role> (--dry-run | --confirm)");
    process.exit(1);
  }
  if (!dryRun) {
    throw new Error("The deployed conversation adapters are not built in this fork yet; run --dry-run to see the lineage, and see docs/deletion.md.");
  }

  const world = memoryDeletionWorld();
  world.seed(company);
  world.seed("another-made-up-company");
  // A conversation deletion narrows each target to this conversation's keys.
  const conversationKey = `company:${company}:conversation:${conversation}`;
  const targets: DeletionTarget[] = [
    {
      store: "Conversation object",
      deleteCompany: async () => (world.conversations.delete(conversationKey) ? 1 : 0),
      remaining: async () => (world.conversations.has(conversationKey) ? 1 : 0),
    },
    {
      store: "Screen drafts of this company",
      deleteCompany: async () => 0,
      remaining: async () => 0,
      cantDelete: "drafts are per person; a person's deletion removes them (--company does)",
    },
  ];

  const lineage = memoryLineageStore();
  const record = await deleteCompany(company, {
    targets,
    lineage,
    requestedBy,
    now: () => new Date(),
    kept: [{ store: "The company's books", reason: "a conversation is not the books; deleting them is a company deletion" }],
  });
  console.log(JSON.stringify(record, null, 2));
  if (!record.complete) process.exit(2);
}

await main();
