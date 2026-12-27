// Step 31: the privacy module's own tests - masking, the mapping's tenant wall,
// retention, deletion and failing closed. No model, no network, made-up people.

import { describe, expect, it } from "vitest";
import {
  applyFlow,
  applyFlowOrFailClosed,
  flowPolicySchema,
  mask,
  memoryPlaceholderStore,
  mergeSpans,
  restore,
  maskAndRestore,
  ruleSpans,
  type PrivacyFilter,
  type PrivacySpan,
} from "../../src/privacy/index.js";

const A = "company-a";
const B = "company-b";

function span(label: PrivacySpan["label"], start: number, end: number): PrivacySpan {
  return { label, start, end };
}

const detectingFilter = (spans: PrivacySpan[]): PrivacyFilter => ({ detect: async () => spans });
const brokenFilter: PrivacyFilter = {
  detect: async () => {
    throw new Error("container stopped");
  },
};

describe("fixed-format rules", () => {
  it("finds emails, phones, national ids, IBANs, cards and key-shaped secrets", () => {
    const key = ["sk", "test", "0000000000000000"].join("-");
    const text = `Email owner@example.invalid, phone 0300-0000000, CNIC 00000-0000000-0, IBAN PK00TEST0000000000000001, card 0000 0000 0000 0001, key ${key}`;
    const labels = ruleSpans(text).map((found) => found.label);
    expect(labels).toContain("private_email");
    expect(labels).toContain("private_phone");
    expect(labels).toContain("account_number");
    expect(labels).toContain("secret");
    // every span is inside the text and non-empty
    for (const found of ruleSpans(text)) expect(text.slice(found.start, found.end).length).toBeGreaterThan(0);
  });

  it("does not mark an ordinary amount or a date", () => {
    expect(ruleSpans("Paid 45,000 on 2026-10-03 for flour")).toEqual([]);
  });
});

describe("merging spans", () => {
  it("merges overlaps into one span that covers both", () => {
    expect(mergeSpans([span("private_person", 4, 10), span("private_phone", 8, 16)])).toEqual([span("private_person", 4, 16)]);
  });
  it("keeps separate spans separate, sorted", () => {
    expect(mergeSpans([span("private_email", 20, 30), span("private_person", 1, 5)])).toEqual([
      span("private_person", 1, 5),
      span("private_email", 20, 30),
    ]);
  });
});

describe("masking", () => {
  it("replaces each span with its label", () => {
    expect(mask("Pay Ayesha Khan 45,000", [span("private_person", 4, 15)])).toBe("Pay [PRIVATE_PERSON] 45,000");
  });
});

describe("mask and restore", () => {
  it("restores only in code, from the company's own store", async () => {
    const store = memoryPlaceholderStore();
    const text = "Paid Ayesha Khan 45,000 to account 0123-4567-8901";
    const spans = [span("private_person", 5, 16), span("account_number", 31, 45)];
    const masked = await maskAndRestore({ text, spans, store, companyId: A, mappingId: "map-1", now: new Date("2026-12-20T10:00:00Z") });
    expect(masked.text).not.toContain("Ayesha");
    expect(masked.text).not.toContain("0123");
    expect(masked.placeholders).toBe(2);
    expect(await restore({ text: masked.text, store, companyId: A, mappingId: "map-1" })).toBe(text);
  });

  it("another company cannot read or delete the mapping", async () => {
    const store = memoryPlaceholderStore();
    await maskAndRestore({ text: "Ayesha Khan", spans: [span("private_person", 0, 11)], store, companyId: A, mappingId: "map-2", now: new Date() });
    expect(await store.values(B, "map-2")).toEqual({});
    expect(await store.deleteMapping(B, "map-2")).toBe(0);
    expect(Object.keys(await store.values(A, "map-2"))).toHaveLength(1);
  });

  it("a placeholder-looking string typed by the customer is not restored to someone else's value", async () => {
    const store = memoryPlaceholderStore();
    await maskAndRestore({ text: "Ayesha Khan", spans: [span("private_person", 0, 11)], store, companyId: A, mappingId: "map-3", now: new Date() });
    const forged = "[PRIVATE_PERSON_1]"; // no nonce: never one of ours
    expect(await restore({ text: forged, store, companyId: A, mappingId: "map-3" })).toBe(forged);
  });
});

describe("retention and deletion", () => {
  it("the retention job deletes only that company's expired rows", async () => {
    const store = memoryPlaceholderStore();
    const old = new Date("2026-11-01T00:00:00Z");
    const fresh = new Date("2026-12-20T00:00:00Z");
    await maskAndRestore({ text: "Ayesha Khan", spans: [span("private_person", 0, 11)], store, companyId: A, mappingId: "old-a", now: old });
    await maskAndRestore({ text: "Bilal Ahmed", spans: [span("private_person", 0, 11)], store, companyId: A, mappingId: "new-a", now: fresh });
    await maskAndRestore({ text: "Sana Malik", spans: [span("private_person", 0, 10)], store, companyId: B, mappingId: "old-b", now: old });
    expect(await store.deleteOlderThan(A, new Date("2026-12-01T00:00:00Z"))).toBe(1);
    expect(await store.values(A, "old-a")).toEqual({});
    expect(await store.values(A, "new-a")).not.toEqual({});
    expect(await store.values(B, "old-b")).not.toEqual({});
  });

  it("delete-company erases every mapping of that company only", async () => {
    const store = memoryPlaceholderStore();
    await maskAndRestore({ text: "Ayesha Khan", spans: [span("private_person", 0, 11)], store, companyId: A, mappingId: "d1", now: new Date() });
    await maskAndRestore({ text: "Sana Malik", spans: [span("private_person", 0, 10)], store, companyId: B, mappingId: "d2", now: new Date() });
    expect(await store.deleteCompany(A)).toBe(1);
    expect(await store.values(A, "d1")).toEqual({});
    expect(await store.values(B, "d2")).not.toEqual({});
  });
});

describe("failing closed", () => {
  const maskFlow = flowPolicySchema.parse({ flow: "worker.categorize.request", action: "mask" });
  const restoreFlow = flowPolicySchema.parse({ flow: "close.post.request", action: "mask-and-restore" });
  const refuseFlow = flowPolicySchema.parse({ flow: "logs.request", action: "refuse" });
  const passFlow = flowPolicySchema.parse({ flow: "log.job-id", action: "pass" });
  const routeFlow = flowPolicySchema.parse({ flow: "model.answer.request", action: "route", routeTo: "customer-financial" });

  it("never sends text unmasked when the filter is down", async () => {
    for (const flow of [maskFlow, restoreFlow, refuseFlow]) {
      const outcome = await applyFlowOrFailClosed(flow, { filter: brokenFilter, store: memoryPlaceholderStore(), companyId: A, mappingId: "m" }, "Ayesha Khan 0300-0000000");
      expect(outcome.kind).toBe("refused");
      if (outcome.kind === "refused") expect(outcome.code).toBe("filter-unavailable");
    }
  });

  it("pass and route still work when the filter is down, because their destination is allowed", async () => {
    expect((await applyFlowOrFailClosed(passFlow, { filter: brokenFilter }, "x")).kind).toBe("passed");
    const routed = await applyFlowOrFailClosed(routeFlow, { filter: brokenFilter }, "x");
    expect(routed.kind).toBe("routed");
    if (routed.kind === "routed") expect(routed.dataClass).toBe("customer-financial");
  });

  it("refuses text with personal data and passes text without it", async () => {
    const filter = detectingFilter([span("private_person", 0, 11)]);
    const withData = await applyFlow(refuseFlow, { filter }, "Ayesha Khan");
    expect(withData.kind).toBe("refused");
    const clean = await applyFlow(refuseFlow, { filter: detectingFilter([]) }, "nothing personal");
    expect(clean.kind).toBe("passed");
  });

  it("acts only on the labels the flow names", async () => {
    const flow = flowPolicySchema.parse({ flow: "worker.categorize.request", action: "mask", labels: ["private_person"] });
    const outcome = await applyFlow(flow, { filter: detectingFilter([span("private_person", 0, 11), span("account_number", 12, 26)]) }, "Ayesha Khan 0123-4567-8901");
    expect(outcome.kind).toBe("masked");
    if (outcome.kind === "masked") {
      expect(outcome.text).toContain("[PRIVATE_PERSON]");
      expect(outcome.text).toContain("0123-4567-8901"); // not this flow's label
    }
  });

  it("a flow with no action fails validation rather than defaulting", () => {
    expect(() => flowPolicySchema.parse({ flow: "x" })).toThrow();
  });
});
