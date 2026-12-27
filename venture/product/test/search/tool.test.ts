// Step 32: the search tool is one definition, checked like every other tool.
import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import { testEmbedder } from "../../src/search/embedder.js";
import { SearchService } from "../../src/search/service.js";
import { memorySearchStore } from "../../src/search/store.js";
import { callTool, type ToolDeps } from "../../src/tools/registry.js";

const owner: Caller = { userId: "owner-a", companyId: "company-a", role: "owner" };
const viewer: Caller = { userId: "viewer-a", companyId: "company-a", role: "viewer" };

async function deps() {
  const store = memorySearchStore();
  const service = new SearchService({ store, embedder: testEmbedder(), threshold: 0.3 });
  // The search tool reads only `search`; the other services belong to other tools.
  return { search: service } as unknown as ToolDeps;
}

describe("search_documents as a tool", () => {
  it("is in the registry, read-only, and open to a viewer", async () => {
    const result = await callTool("search_documents", viewer, { query: "anything about fuel" }, await deps());
    expect(result.ok).toBe(true);
    if (result.ok) expect((result.data as { abstained: boolean }).abstained).toBe(true);
  });

  it("accepts no company or user id in its input", async () => {
    const result = await callTool("search_documents", owner, { query: "fuel", companyId: "company-b" }, await deps());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("invalid-input");
  });

  it("says search is not configured rather than pretending", async () => {
    const result = await callTool("search_documents", owner, { query: "fuel" }, { now: () => new Date() } as unknown as ToolDeps);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("tool-error");
  });
});
