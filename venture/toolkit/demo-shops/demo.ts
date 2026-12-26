// Why: shows what CloseBook would hand an owner, on made-up shops.
// Run: node demo.ts   It fails if any answer differs from the expected one.

import { readFileSync } from "node:fs";
import { matchBankLine } from "../match-bank-line/match.ts";
import type { BankLine, MatchResult, OpenDocument } from "../match-bank-line/types.ts";

type Shop = {
  name: string;
  about: string;
  documents: OpenDocument[];
  lines: (BankLine & { expect: string })[];
};

const file = new URL("./shops.json", import.meta.url);
const { notice, shops } = JSON.parse(readFileSync(file, "utf8")) as { notice: string; shops: Shop[] };

function short(result: MatchResult): string {
  if (result.kind === "match") return `match ${result.documentId}`;
  if (result.kind === "ambiguous") return `ambiguous ${result.documentIds.join(",")}`;
  return `no_match ${result.reason}`;
}

console.log(notice);
let wrong = 0;
for (const shop of shops) {
  let forPerson = 0;
  console.log(`\n${shop.name} (${shop.about})`);
  for (const line of shop.lines) {
    // Each shop's lines meet only that shop's documents.
    const got = short(matchBankLine(line, shop.documents));
    if (got !== line.expect) wrong += 1;
    if (!got.startsWith("match")) forPerson += 1;
    const amount = `${(line.amountMinor / 100).toFixed(2)} ${line.direction}`;
    console.log(`  ${line.date}  ${amount.padEnd(12)} ${line.reference.padEnd(20)} ${got}${got === line.expect ? "" : `  WRONG, expected ${line.expect}`}`);
  }
  console.log(`  ${shop.lines.length - forPerson} suggested, ${forPerson} for a person to answer`);
}
if (wrong > 0) {
  console.error(`\n${wrong} wrong`);
  process.exitCode = 1;
}
