import { describe, expect, it } from "vitest";
import { CaseFile } from "../src/casefile/case-file.js";
import { memoryCaseFileStore } from "../src/casefile/store.js";
import { Refused } from "../src/core/errors.js";
import type { Caller } from "../src/core/context.js";

const ownerA: Caller = { userId: "user-a", companyId: "company-a", role: "owner" };
const ownerB: Caller = { userId: "user-b", companyId: "company-b", role: "owner" };
let tick = 0;
const now = () => new Date(`2026-12-19T10:00:0${tick++}Z`);

function setup() {
  return new CaseFile(memoryCaseFileStore(), now);
}

describe("the case file (SSoR)", () => {
  it("assigns the origin from the channel on the server, never from the writer", async () => {
    const caseFile = setup();
    const matter = await caseFile.openMatter(ownerA, "2026-11");
    const claim = await caseFile.record(ownerA, matter.id, {
      kind: "claim",
      text: "owner says the flour bill is paid",
      channel: "whatsapp",
      occurredAt: "2026-11-30T09:00:00Z",
    });
    expect(claim.origin).toBe("reported");
    await expect(
      // @ts-expect-error a writer may not set the origin
      caseFile.record(ownerA, matter.id, { kind: "claim", text: "x", channel: "whatsapp", origin: "confirmed", occurredAt: "2026-11-30T09:00:00Z" }),
    ).rejects.toThrow();
  });

  it("keeps two times, and never edits a record: a correction supersedes it", async () => {
    const caseFile = setup();
    const matter = await caseFile.openMatter(ownerA, "2026-11");
    const original = await caseFile.record(ownerA, matter.id, {
      kind: "claim",
      text: "waiting on the owner",
      channel: "model",
      occurredAt: "2026-11-30T09:00:00Z",
    });
    expect(original.origin).toBe("inferred");
    expect(original.occurredAt).toBe("2026-11-30T09:00:00Z");
    expect(original.recordedAt).not.toBe(original.occurredAt);

    const correction = await caseFile.correct(ownerA, matter.id, original.id, {
      kind: "claim",
      text: "owner answered on 2 Dec",
      channel: "human-confirmed",
      occurredAt: "2026-12-02T12:00:00Z",
    });
    const history = await caseFile.history(ownerA, matter.id);
    expect(history.find((r) => r.id === original.id)?.supersededBy).toBe(correction.id);
    expect(history.find((r) => r.id === original.id)?.text).toBe("waiting on the owner");
  });

  it("records a decision with the KSoR versions it relied on, before the action", async () => {
    const caseFile = setup();
    const matter = await caseFile.openMatter(ownerA, "2026-11");
    const decision = await caseFile.record(ownerA, matter.id, {
      kind: "decision",
      action: "post entries",
      read: ["bank statement 2026-11", "receipt 0014"],
      ksorVersions: ["rules/rule-02-source-document@1"],
      channel: "model",
      occurredAt: "2026-11-30T09:05:00Z",
    });
    expect(decision.ksorVersions).toEqual(["rules/rule-02-source-document@1"]);
  });

  it("refuses another company's matter", async () => {
    const caseFile = setup();
    const matter = await caseFile.openMatter(ownerA, "2026-11");
    await expect(caseFile.history(ownerB, matter.id)).rejects.toThrow(Refused);
  });

  it("lets a new worker with no chat history resume from the file alone", async () => {
    const store = memoryCaseFileStore();
    const first = new CaseFile(store, now);
    const matter = await first.openMatter(ownerA, "2026-11");
    await first.record(ownerA, matter.id, { kind: "claim", text: "question asked: is this duplicate?", channel: "model", occurredAt: "2026-11-30T09:00:00Z" });
    const freshWorker = new CaseFile(store, now);
    const state = await freshWorker.resume(ownerA, matter.id);
    expect(state.pendingQuestion).toBe("is this duplicate?");
  });
});
