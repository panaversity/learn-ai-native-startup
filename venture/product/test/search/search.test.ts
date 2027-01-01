// Why: a search must cite, or say that it found nothing. And the nearest passage of another shop must never be the answer.
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { conversationName } from "../../src/conversations.ts";
import { database } from "../../src/db.ts";
import { seam as filter } from "../../src/privacy/filter.ts";
import { seam } from "../../src/search/embed.ts";
import { publish } from "../../src/search/knowledge.ts";
import { search } from "../../src/search/search.ts";
import { split } from "../../src/search/split.ts";
import { as, eventually } from "../people.ts";
import { plan, resetPlan } from "../script.ts";
import { appDb, demoShop, rows, seed } from "../seed.ts";
import { add, byTopic } from "./helpers.ts";

const POLICY = "# Policy\n\n## Van\nFuel for the van is paid by the shop.\nKeep the slip.\n\n## Food\nLunch is not paid. Code FD-778.\n";
const shop = async () => (await seed(demoShop())).companyId;
const [realEmbed, realFilter] = [seam.embed, filter.ask];
beforeEach(() => { seam.embed = byTopic; });
afterEach(async () => { seam.embed = realEmbed; filter.ask = realFilter; await publish(database(env.OWNER_URL), [], async () => null); });
const rule = (text: string) => ({ path: "rules/van.md", sha256: "a".repeat(64), text });

describe("a document is cut into passages", () => {
  it("that say where they stood", () => {
    expect(split(POLICY).map((p) => [p.heading, p.lineFrom, p.lineTo, p.body])).toEqual([["Van", 4, 5, "Fuel for the van is paid by the shop.\nKeep the slip."], ["Food", 8, 8, "Lunch is not paid. Code FD-778."]]);
  });
  it("and nothing is lost, however long a line is", () => {
    const long = Array.from({ length: 600 }, (_, i) => `word${i}`).join(" ");
    const cut = split(`a\n${long}\nb\n\n${"x".repeat(2000)}`);
    expect(cut.map((p) => p.body).join(" ").replace(/\s+/g, "")).toBe(`a${long}b${"x".repeat(2000)}`.replace(/\s+/g, ""));
    expect(Math.max(...cut.map((p) => p.body.length))).toBeLessThanOrEqual(1000);
    expect(cut.every((p) => p.lineFrom <= p.lineTo && p.lineFrom > 0)).toBe(true);
  });
});

describe("searching", () => {
  it("finds a passage said in other words, with its document and lines", async () => {
    const id = await shop();
    await add(id, "Policy", POLICY);
    const { found, by } = await search(env, id, "Do we cover petrol?");
    expect(by).toBe("meaning and words");
    expect(found).toEqual([{ source: "your document", document: "Policy", version: null, lines: "4-5", heading: "Van", quote: "Fuel for the van is paid by the shop.\nKeep the slip.", closeness: 1 }]);
  });
  it("finds a code by how it is written, and says nothing when nothing is close", async () => {
    const id = await shop();
    await add(id, "Policy", POLICY);
    expect((await search(env, id, "what is fd-778?")).found.map((f) => f.lines)).toEqual(["8"]);
    expect((await search(env, id, "Who repairs the roof?")).found).toEqual([]);
  });
  it("never finds another shop's passage, even when it is the nearest", async () => {
    const [mine, theirs] = [await shop(), await shop()];
    await add(theirs, "Theirs", "A deposit is thirty percent. Code ZZ-901.");
    await add(mine, "Mine", POLICY);
    expect((await search(env, theirs, "How big is the deposit?")).found).toHaveLength(1);
    expect((await search(env, mine, "How big is the deposit?")).found).toEqual([]);
    expect((await search(env, mine, "ZZ-901")).found).toEqual([]);
  });
  it("without the embedder it compares words, and says so", async () => {
    const id = await shop();
    await add(id, "Policy", POLICY);
    seam.embed = async () => { throw new Error("down"); };
    expect(await search(env, id, "Is fuel for the van paid?")).toMatchObject({ by: "words only", found: [{ lines: "4-5" }] });
    expect((await search(env, id, "Is petrol covered?")).found).toEqual([]);
  });
});

describe("reading a document", () => {
  it("twice makes no second copy, and a newer text under the same name takes its place", async () => {
    const id = await shop();
    await add(id, "Policy", POLICY);
    await add(id, "Policy", POLICY);
    expect(await rows(id, "SELECT passage FROM passages ORDER BY 1")).toEqual([{ passage: 1 }, { passage: 2 }]);
    await add(id, "Policy", "Fuel is no longer paid.");
    await eventually(() => rows<{ body: string }>(id, "SELECT body FROM passages"), (r) => r.length === 1 && r[0]!.body === "Fuel is no longer paid.");
  });
  it("sends no name to the embedder, and quotes the text whole", async () => {
    const id = await shop();
    const seen: string[] = [];
    seam.embed = async (e, texts) => { seen.push(...texts); return byTopic(e, texts); };
    await add(id, "Staff", "Zanele Canary orders the stock. Her phone is +27 11 555 0199.");
    const { found } = await search(env, id, "What does Zanele Canary do?");
    expect(found[0]!.quote).toContain("Zanele Canary");
    expect(seen).toHaveLength(2);
    expect(seen.join()).toContain("[PRIVATE_PERSON]");
    expect(seen.join()).not.toMatch(/Zanele|555 0199/);
  });
  it("waits while the filter is down and never sends it unchecked. If that lasts, it says that it failed", async () => {
    const id = await shop();
    const seen: string[] = [];
    seam.embed = async (e, texts) => { seen.push(...texts); return byTopic(e, texts); };
    filter.ask = async () => { throw new Error("down"); };
    await add(id, "Staff", "Zanele Canary orders the stock.");
    expect(await rows(id, "SELECT status FROM documents")).toEqual([{ status: "failed" }]);
    expect((await search(env, id, "Zanele Canary")).by).toBe("words only");
    expect(seen).toEqual([]);
  });
});

describe("the rules our expert approved", () => {
  it("are found by every shop, with their version, and nobody but the owner of the tables can write there", async () => {
    const id = await shop();
    await publish(database(env.OWNER_URL), [rule("---\ntitle: x\n---\n# Van\nPetrol needs a slip.")], (t) => byTopic(env, t));
    expect((await search(env, id, "van fuel?")).found).toEqual([{ source: "our accountant's rule", document: "rules/van.md", version: "a".repeat(12), lines: "5", heading: "Van", quote: "Petrol needs a slip.", closeness: 1 }]);
    await expect(appDb().tx(id, (q) => q("INSERT INTO knowledge_passages (document, version, passage, line_from, line_to, heading, body) VALUES ('x', 'x', 1, 1, 1, '', 'x')"))).rejects.toThrow(/permission denied/);
    await expect(appDb().tx(id, (q) => q("DELETE FROM knowledge_passages"))).rejects.toThrow(/permission denied/);
    // Taken out of the record, it is gone here too.
    await publish(database(env.OWNER_URL), [], async () => null);
    expect((await search(env, id, "van fuel?")).found).toEqual([]);
  });
});

describe("the tool", () => {
  const ask = async (companyId: string, question: string) => {
    resetPlan([{ tool: "search_documents", input: { question } }, { text: "ok" }]);
    const chat = env.CLOSEBOOK_WORKER.getByName(conversationName(companyId, crypto.randomUUID()));
    await chat.receive("olive", { id: "m", text: question });
    await chat.result("m");
    return plan.toolResults.join("");
  };
  it("tells the model to cite, to abstain, and not to choose between a rule and the shop's own paper", async () => {
    const id = await shop();
    await add(id, "Policy", POLICY);
    expect(await ask(id, "Do we cover petrol?")).toMatch(/name the document and lines.*4-5/s);
    expect(await ask(id, "Who repairs the roof?")).toContain("The documents don't answer this");
    await publish(database(env.OWNER_URL), [rule("Petrol is never paid.")], (t) => byTopic(env, t));
    expect(await ask(id, "Do we cover petrol?")).toContain("If they disagree, don't choose");
  });
});

describe("the page", () => {
  it("takes a text, refuses what isn't one, and takes it out again with its passages", async () => {
    const id = await shop();
    const olive = await as(id, "olive");
    expect((await olive.form("/documents", { name: "Policy", text: POLICY })).status).toBe(200);
    await eventually(() => rows(id, "SELECT 1 FROM passages"), (r) => r.length === 2);
    expect(await (await olive.get("/documents")).text()).toContain("Policy");
    expect((await olive.form("/documents", { name: "", text: POLICY })).status).toBe(400);
    expect((await olive.form("/documents", { name: "Big", text: "x".repeat(200_001) })).status).toBe(400);
    const [d] = await rows<{ document_id: string }>(id, "SELECT document_id FROM documents");
    // A stranger to this shop can't take it out by its ID.
    await (await as(await shop(), "olive")).form("/documents", { remove: d!.document_id });
    expect(await rows(id, "SELECT 1 FROM documents")).toHaveLength(1);
    await olive.form("/documents", { remove: d!.document_id });
    expect(await rows(id, "SELECT 1 FROM documents")).toEqual([]);
    expect(await rows(id, "SELECT 1 FROM passages")).toEqual([]);
  });
});
