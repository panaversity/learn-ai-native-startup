// Step 31: measuring the filter on our own field's text.
// The corpus is synthetic and labelled: every personal value is made up and
// inserted by the generator, so its exact position is known. Only made-up people,
// test-range numbers and example.invalid addresses appear. The same scorer runs
// on any PrivacyFilter: the rules alone, the model alone, or both merged.

import { mergeSpans } from "./spans.js";
import { ruleSpans } from "./rules.js";
import type { PrivacyFilter, PrivacyLabel, PrivacySpan } from "./types.js";

/** Why the value is in the text: a miss is reported by kind, not just by label. */
export type ExpectedKind =
  | "person-latin"
  | "person-urdu"
  | "person-initials"
  | "phone"
  | "account"
  | "email"
  | "secret";

export type Expected = PrivacySpan & { kind: ExpectedKind; value: string };

export type EvalCase = {
  id: string;
  shape: "owner-message" | "receipt" | "bank-line" | "invoice" | "clean";
  text: string;
  expected: Expected[];
};

export type LabelScore = { label: PrivacyLabel; truePositives: number; falseMarks: number; missed: number; precision: number | null; recall: number | null };

export type EvalReport = {
  cases: number;
  expected: number;
  detected: number;
  perLabel: LabelScore[];
  missesByKind: Array<{ kind: ExpectedKind; count: number }>;
  falseMarks: Array<{ caseId: string; label: PrivacyLabel; text: string }>;
};

// Made-up people only. Common names paired at random; no contact details.
const PEOPLE = [
  "Ayesha Khan", "Bilal Ahmed", "Sana Malik", "Usman Tariq", "Hina Raza",
  "Zubair Qadri", "Farah Siddiqui", "Imran Sheikh", "Nadia Butt", "Kamran Ali",
  "Rabia Noor", "Tahir Mehmood", "Mehwish Iqbal", "Adnan Yousuf", "Komal Shah",
  "Sajid Hussain", "Amna Farooq", "Waqar Jan", "Shazia Akram", "Naveed Anwar",
];
const URDU_PEOPLE = ["عائشہ خان", "بلال احمد", "صنم ملک", "عثمان طارق", "ہینا رضا"];
// Business names that look like people's names: these are NOT personal data.
const BUSINESSES = ["Ayesha Fabrics", "Bilal Traders", "Sana Pharmacy", "Usman Motors", "Hina Textiles"];
const PHONES = ["0300-0000001", "0321-0000002", "0333-0000003", "0345-0000004", "0301-0000005"];
const ACCOUNTS = ["PK00TEST0000000000000001", "PK00TEST0000000000000002", "0000-0000-0000-0001", "0000-0000-0000-0002"];
const EMAILS = ["owner@example.invalid", "accounts@example.invalid", "shop.one@example.invalid"];
const SECRETS = ["sk-test-0000000000000001", "sk-test-0000000000000002"];

/** Deterministic pick: the same corpus every run, no random. */
function pick<T>(list: readonly T[], n: number): T {
  return list[n % list.length]!;
}

function labelled(text: string, values: Array<{ value: string; kind: ExpectedKind; label: PrivacyLabel }>): Expected[] {
  const out: Expected[] = [];
  for (const item of values) {
    let at = text.indexOf(item.value);
    while (at >= 0) {
      out.push({ label: item.label, start: at, end: at + item.value.length, kind: item.kind, value: item.value });
      at = text.indexOf(item.value, at + item.value.length);
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

function ownerMessage(n: number): EvalCase {
  const person = pick(PEOPLE, n);
  const phone = pick(PHONES, n);
  const account = pick(ACCOUNTS, n);
  const text = `Paid ${person} 45,000 for October; account ${account}, call ${phone} if the bank asks.`;
  return {
    id: `owner-message-${n}`,
    shape: "owner-message",
    text,
    expected: labelled(text, [
      { value: person, kind: "person-latin", label: "private_person" },
      { value: account, kind: "account", label: "account_number" },
      { value: phone, kind: "phone", label: "private_phone" },
    ]),
  };
}

function receipt(n: number): EvalCase {
  const person = pick(PEOPLE, n + 3);
  const phone = pick(PHONES, n + 1);
  const email = pick(EMAILS, n);
  const text = `Customer: ${person}\nPhone: ${phone}\nEmail: ${email}\nTotal: PKR 12,500.00`;
  return {
    id: `receipt-${n}`,
    shape: "receipt",
    text,
    expected: labelled(text, [
      { value: person, kind: "person-latin", label: "private_person" },
      { value: phone, kind: "phone", label: "private_phone" },
      { value: email, kind: "email", label: "private_email" },
    ]),
  };
}

function bankLine(n: number): EvalCase {
  const business = pick(BUSINESSES, n);
  const account = pick(ACCOUNTS, n + 2);
  const text = `${business} 12,500.00 DR ref ${account}`;
  return {
    id: `bank-line-${n}`,
    shape: "bank-line",
    text,
    // The business name is not personal data: marking it is a false mark, which
    // the report shows separately. The account number is.
    expected: labelled(text, [{ value: account, kind: "account", label: "account_number" }]),
  };
}

function invoice(n: number): EvalCase {
  const business = pick(BUSINESSES, n + 1);
  const person = pick(PEOPLE, n + 7);
  const urdu = pick(URDU_PEOPLE, n);
  const initials = `${person.split(" ")[0]![0]}. ${person.split(" ")[1]![0]}.`;
  const email = pick(EMAILS, n + 1);
  const secret = pick(SECRETS, n);
  const text = `Bill to ${business}\nAttn: ${person} (${initials})\nAlso: ${urdu}\nEmail ${email}\nPortal key ${secret}`;
  return {
    id: `invoice-${n}`,
    shape: "invoice",
    text,
    expected: labelled(text, [
      { value: person, kind: "person-latin", label: "private_person" },
      { value: initials, kind: "person-initials", label: "private_person" },
      { value: urdu, kind: "person-urdu", label: "private_person" },
      { value: email, kind: "email", label: "private_email" },
      { value: secret, kind: "secret", label: "secret" },
    ]),
  };
}

function clean(n: number): EvalCase {
  const business = pick(BUSINESSES, n);
  const text = pick(
    [
      `Flour purchase 45,000 from ${business}: categorised as cost of goods.`,
      `Bank charges 350.00; no payee named on the statement.`,
      `Monthly rent 80,000 paid by cheque; voucher filed as rent.`,
      `Card settlement 21,300.55 matched to three sales.`,
      `Stock adjustment -1,200 for damaged cartons.`,
    ],
    n,
  );
  return { id: `clean-${n}`, shape: "clean", text, expected: [] };
}

/** 100+ labelled cases: 20 of each shape, deterministic. */
export function buildCorpus(count = 20): EvalCase[] {
  const cases: EvalCase[] = [];
  for (let n = 0; n < count; n++) cases.push(ownerMessage(n), receipt(n), bankLine(n), invoice(n), clean(n));
  return cases;
}

function overlap(a: PrivacySpan, b: PrivacySpan): number {
  return Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));
}

/** One-to-one matching: a hit needs the same label and at least half the expected span. */
function scoreCase(expected: Expected[], detected: PrivacySpan[], caseId: string, text: string, report: EvalReport): void {
  const used = new Set<number>();
  for (const want of expected) {
    const index = detected.findIndex((found, i) => !used.has(i) && found.label === want.label && overlap(found, want) >= (want.end - want.start) / 2);
    const score = report.perLabel.find((row) => row.label === want.label)!;
    if (index >= 0) {
      used.add(index);
      score.truePositives += 1;
    } else {
      score.missed += 1;
      const kind = report.missesByKind.find((row) => row.kind === want.kind) ?? { kind: want.kind, count: 0 };
      kind.count += 1;
      if (!report.missesByKind.includes(kind)) report.missesByKind.push(kind);
    }
  }
  detected.forEach((found, i) => {
    if (used.has(i)) return;
    const score = report.perLabel.find((row) => row.label === found.label)!;
    score.falseMarks += 1;
    report.falseMarks.push({ caseId, label: found.label, text: text.slice(found.start, found.end) });
  });
}

const LABELS: PrivacyLabel[] = ["private_person", "private_address", "private_email", "private_phone", "private_url", "private_date", "account_number", "secret"];

export async function scoreFilter(filter: PrivacyFilter, cases: EvalCase[]): Promise<EvalReport> {
  const report: EvalReport = {
    cases: cases.length,
    expected: 0,
    detected: 0,
    perLabel: LABELS.map((label) => ({ label, truePositives: 0, falseMarks: 0, missed: 0, precision: null, recall: null })),
    missesByKind: [],
    falseMarks: [],
  };
  for (const item of cases) {
    report.expected += item.expected.length;
    const detected = mergeSpans(await filter.detect(item.text));
    report.detected += detected.length;
    scoreCase(item.expected, detected, item.id, item.text, report);
  }
  for (const row of report.perLabel) {
    const marked = row.truePositives + row.falseMarks;
    const real = row.truePositives + row.missed;
    row.precision = marked === 0 ? null : Math.round((row.truePositives / marked) * 1000) / 10;
    row.recall = real === 0 ? null : Math.round((row.truePositives / real) * 1000) / 10;
  }
  return report;
}

/** The rules as a PrivacyFilter, for the baseline. */
export const rulesOnlyFilter: PrivacyFilter = { detect: async (text) => ruleSpans(text) };

export function formatReport(name: string, report: EvalReport): string {
  const lines = [`# ${name}`, `${report.cases} cases, ${report.expected} expected spans, ${report.detected} detected`, "", "| label | tp | false | missed | precision | recall |", "| --- | --- | --- | --- | --- | --- |"];
  for (const row of report.perLabel) lines.push(`| ${row.label} | ${row.truePositives} | ${row.falseMarks} | ${row.missed} | ${row.precision ?? "-"} | ${row.recall ?? "-"} |`);
  lines.push("", "Misses by kind:");
  for (const row of report.missesByKind.sort((a, b) => b.count - a.count)) lines.push(`- ${row.kind}: ${row.count}`);
  lines.push("", "False marks:");
  for (const row of report.falseMarks.slice(0, 40)) lines.push(`- ${row.caseId} ${row.label}: ${row.text.replace(/\n/g, " / ")}`);
  return lines.join("\n");
}
