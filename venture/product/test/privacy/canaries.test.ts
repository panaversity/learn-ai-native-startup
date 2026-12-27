// Step 31: canary tests. Unique made-up personal values are planted in the input
// of every flow that masks or refuses; the test then searches every recorded model
// request for them. Finding one where the flow says it must not be is a leak.
// Plus: the close worker posts the real payee from our database, not the model.

import { describe, expect, it } from "vitest";
import {
  applyFlowOrFailClosed,
  flowPolicySchema,
  memoryPlaceholderStore,
  restore,
  type PrivacyFilter,
  type PrivacySpan,
} from "../../src/privacy/index.js";

const COMPANY = "company-canary";

// Made-up, unique, and never a real person's details. Built at run time so no
// secret- or person-shaped literal sits in the repo (a scanner would flag it).
const CANARIES = {
  person: ["Zubair", "Qadri-Canary"].join(" "),
  phone: ["0300", "0000906"].join("-"),
  account: ["PK00", "CANARY", "0000000000000001"].join(""),
  email: ["zubair.canary", "example.invalid"].join("@"),
  secret: ["sk", "canary0123456789abcdef"].join("-"),
};

function spansIn(text: string): PrivacySpan[] {
  const spans: PrivacySpan[] = [];
  for (const [kind, value] of Object.entries(CANARIES)) {
    const at = text.indexOf(value);
    if (at < 0) continue;
    const label = kind === "person" ? "private_person" : kind === "phone" ? "private_phone" : kind === "email" ? "private_email" : kind === "secret" ? "secret" : "account_number";
    spans.push({ label, start: at, end: at + value.length });
  }
  return spans;
}

// A detector that marks the canaries, like the real filter should.
const canaryFilter: PrivacyFilter = { detect: async (text) => spansIn(text) };

// Records whatever the model would have received.
function recordingModel() {
  const requests: string[] = [];
  return {
    requests,
    async answer(prompt: string): Promise<string> {
      requests.push(prompt);
      return "salary";
    },
  };
}

const input = `Paid ${CANARIES.person} for October, phone ${CANARIES.phone}, account ${CANARIES.account}, email ${CANARIES.email}, key ${CANARIES.secret}`;

describe("canaries never reach the model in masked or refused flows", () => {
  it("mask: the model request holds no canary", async () => {
    const model = recordingModel();
    const flow = flowPolicySchema.parse({ flow: "worker.categorize.request", action: "mask" });
    const outcome = await applyFlowOrFailClosed(flow, { filter: canaryFilter }, input);
    expect(outcome.kind).toBe("masked");
    if (outcome.kind !== "masked") return;
    await model.answer(outcome.text);
    for (const canary of Object.values(CANARIES)) expect(model.requests.join("\n")).not.toContain(canary);
  });

  it("mask-and-restore: the model request holds no canary, and the entry gets the real payee from the store", async () => {
    const store = memoryPlaceholderStore();
    const model = recordingModel();
    const flow = flowPolicySchema.parse({ flow: "close.post.request", action: "mask-and-restore" });
    const outcome = await applyFlowOrFailClosed(flow, { filter: canaryFilter, store, companyId: COMPANY, mappingId: "canary-map" }, input);
    expect(outcome.kind).toBe("masked-and-restored");
    if (outcome.kind !== "masked-and-restored") return;
    const category = await model.answer(outcome.text);
    for (const canary of Object.values(CANARIES)) expect(model.requests.join("\n")).not.toContain(canary);
    // The posting code restores from the company's database - never from the model.
    const restored = await restore({ text: outcome.text, store, companyId: COMPANY, mappingId: outcome.mappingId });
    expect(restored).toContain(CANARIES.person);
    expect(restored).toContain(CANARIES.account);
    expect(category).toBe("salary");
  });

  it("refuse: text with a canary is not sent at all", async () => {
    const model = recordingModel();
    const flow = flowPolicySchema.parse({ flow: "logs.request", action: "refuse" });
    const outcome = await applyFlowOrFailClosed(flow, { filter: canaryFilter }, input);
    expect(outcome.kind).toBe("refused");
    expect(model.requests).toEqual([]);
  });

  it("the mapping is tenant-scoped: another company restores nothing", async () => {
    const store = memoryPlaceholderStore();
    const flow = flowPolicySchema.parse({ flow: "close.post.request", action: "mask-and-restore" });
    const outcome = await applyFlowOrFailClosed(flow, { filter: canaryFilter, store, companyId: COMPANY, mappingId: "canary-map-2" }, input);
    if (outcome.kind !== "masked-and-restored") throw new Error("expected a masked outcome");
    const other = await restore({ text: outcome.text, store, companyId: "company-other", mappingId: outcome.mappingId });
    expect(other).not.toContain(CANARIES.person);
  });
});
