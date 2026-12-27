// Step 31: the Container adapter - a real HTTP contract, tested with a fake fetch.

import { afterEach, describe, expect, it, vi } from "vitest";
import { containerFilter } from "../../src/privacy/adapters/container.js";

const text = "Paid Ayesha Khan 0300-0000001";

afterEach(() => vi.unstubAllGlobals());

function answer(body: unknown, status = 200) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
}

describe("the privacy filter container adapter", () => {
  it("sends the text and returns validated spans", async () => {
    const fetchMock = answer({ spans: [{ label: "private_person", start: 5, end: 16, score: 0.9 }], model: "openai/privacy-filter" });
    vi.stubGlobal("fetch", fetchMock);
    const spans = await containerFilter({ url: "http://filter:8080" }).detect(text, { operatingPoint: "broad" });
    expect(spans).toEqual([{ label: "private_person", start: 5, end: 16 }]);
    const body = JSON.parse(String((fetchMock.mock.calls[0] as unknown[])[1] && ((fetchMock.mock.calls[0] as unknown[])[1] as RequestInit).body));
    expect(body).toEqual({ text, operatingPoint: "broad" });
  });

  it("throws on a non-answer, so the caller fails closed", async () => {
    vi.stubGlobal("fetch", answer({ error: "filter-unavailable" }, 503));
    await expect(containerFilter({ url: "http://filter:8080" }).detect(text)).rejects.toThrow("503");
  });

  it("throws when the answer's spans do not fit the text", async () => {
    vi.stubGlobal("fetch", answer({ spans: [{ label: "private_person", start: 0, end: 999, score: 0.9 }], model: "m" }));
    await expect(containerFilter({ url: "http://filter:8080" }).detect(text)).rejects.toThrow();
  });

  it("rejects an unknown label instead of dropping it", async () => {
    vi.stubGlobal("fetch", answer({ spans: [{ label: "name", start: 0, end: 5, score: 0.9 }], model: "m" }));
    await expect(containerFilter({ url: "http://filter:8080" }).detect(text)).rejects.toThrow();
  });
});
