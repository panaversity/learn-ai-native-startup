// Tests for the Anthropic adapter's safe error handling. Fetch is stubbed:
// no request leaves this process, and the key is a fake constant.

import { afterEach, describe, expect, it, vi } from "vitest";
import { anthropicModel } from "../src/model.js";

const FAKE_KEY = "test-key-not-a-real-key";
const BODY_SECRET = ["sk", "ant", "fake", "secret", "in", "error", "body"].join("-");

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the Anthropic adapter", () => {
  it("reports the status but never the key or the provider's body", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: { message: `rejected ${FAKE_KEY} ${BODY_SECRET}` } }), {
            status: 401,
          }),
      ),
    );
    const model = anthropicModel({ apiKey: FAKE_KEY, model: "claude-sonnet-5-5" });

    const error = await model({
      system: "s",
      messages: [{ role: "user", content: "hi" }],
      tools: [],
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("401");
    expect((error as Error).message).not.toContain(FAKE_KEY);
    expect((error as Error).message).not.toContain(BODY_SECRET);
  });
});
