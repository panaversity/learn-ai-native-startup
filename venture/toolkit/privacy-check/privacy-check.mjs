#!/usr/bin/env node
// privacy-check: a second pair of eyes before a commit, never a replacement for
// reading your diff. It lists anything personal-looking in the files you are
// about to commit - and prints only where it is and what kind, never the value.
//
// Usage:
//   node privacy-check.mjs              # files staged in git
//   node privacy-check.mjs a.md b.md    # files you name
//   node privacy-check.mjs --self-test
//
// Exit code 1 when anything is found.

import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";

const CHECKS = [
  { kind: "email", pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  { kind: "phone", pattern: /(?:\+92|0092|0)[\s-]?\d{2,4}[\s-]?\d{6,7}\b/g },
  { kind: "national-id", pattern: /\b\d{5}-\d{7}-\d\b/g },
  { kind: "iban", pattern: /\bPK\d{2}[A-Z]{4}\d{16}\b/g },
  { kind: "card-like", pattern: /\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/g },
  { kind: "key-shaped", pattern: /\b(?:sk|pk|ghp|glpat|xox[abp])[-_][A-Za-z0-9_-]{10,}\b/g },
];

// Values that are clearly examples, not a person's data. A match with regex
// syntax in it is source code (a pattern definition), not a real value.
function isExample(value) {
  if (/[\\[\]{}()]/.test(value)) return true;
  return /example\.(invalid|com)|canary|test|xxxx|0000|1234-?5678|your-|placeholder/i.test(value);
}

export function scan(text) {
  const findings = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    // A line that defines a detector pattern is regex source, not a person's data.
    if (line.includes("pattern:")) return;
    for (const check of CHECKS) {
      check.pattern.lastIndex = 0;
      for (const match of line.matchAll(check.pattern)) {
        if (isExample(match[0])) continue;
        findings.push({ line: i + 1, kind: check.kind });
      }
    }
  });
  return findings;
}

function filesToScan(args) {
  if (args.length > 0) return args;
  const out = execFileSync("git", ["diff", "--cached", "--name-only", "--diff-filter=ACMR"], { encoding: "utf8" });
  return out.split(/\r?\n/).filter(Boolean);
}

function main() {
  const args = process.argv.slice(2);
  if (args[0] === "--self-test") {
    // Built at run time so no personal-looking value is ever stored in this file.
    const fakePhone = "03" + "00" + "-" + "555" + "1122";
    const fakeEmail = "someone" + "@" + "real-shop" + ".com";
    const clean = "Paid 45,000 for flour from Metro Wholesale.";
    const found = scan(`call ${fakePhone} or ${fakeEmail}\n${clean}`);
    const kinds = found.map((f) => f.kind).sort();
    if (JSON.stringify(kinds) !== JSON.stringify(["email", "phone"])) {
      console.error("self-test failed:", JSON.stringify(found));
      process.exit(1);
    }
    if (scan("owner@example.invalid 0300-0000000").length !== 0) {
      console.error("self-test failed: examples were flagged");
      process.exit(1);
    }
    console.log("privacy-check self-test: ok");
    return;
  }

  const files = filesToScan(args);
  let total = 0;
  for (const file of files) {
    let text;
    try {
      if (statSync(file).size > 2_000_000) continue;
      text = readFileSync(file, "utf8");
    } catch {
      continue; // deleted or binary
    }
    for (const finding of scan(text)) {
      total += 1;
      console.log(`${file}:${finding.line}: ${finding.kind}`);
    }
  }
  if (total === 0) {
    console.log(`privacy-check: nothing personal-looking in ${files.length} file(s).`);
  } else {
    console.log(`privacy-check: ${total} finding(s). Read each one before committing.`);
    process.exitCode = 1;
  }
}

main();
