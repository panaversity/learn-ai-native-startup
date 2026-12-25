// Why: a skill tells an AI app how a shop works. One shop's must never reach another, and nobody gets what no person approved.
import { createHash } from "node:crypto";
import { env, exports } from "cloudflare:workers";
import { SkillsClient } from "@modelcontextprotocol/client/ext/skills";
import { describe, expect, it } from "vitest";
import { database } from "../../src/db.ts";
import { type Approval, publishSkills } from "../../src/skills/shared.ts";
import { rpc } from "../long-work/rpc.ts";
import { askAccess, connect, decide } from "../mcp/connect.ts";
import { as } from "../people.ts";
import { appDb, demoShop, rows, seed } from "../seed.ts";

const OURS = "skill://closebook/our-books/SKILL.md";
const owner = () => database(env.OWNER_URL);
const shop = async () => (await seed(demoShop())).companyId;
const shownOn = (html: string) => ({ version: /name="version" value="(\d+)"/.exec(html)?.[1] ?? "", shown: /name="shown" value="(\w+)"/.exec(html)?.[1] ?? "" });

/** The owner writes rules, reads the version, and approves it. */
async function approved(companyId: string, rules: string) {
  const olive = await as(companyId, "olive");
  await olive.form("/ai-apps", { do: "draft", rules });
  const shown = shownOn(await (await olive.get("/ai-apps")).text());
  expect((await olive.form("/ai-apps", { do: "approve", ...shown })).status).toBe(303);
  return { olive, ...shown };
}
const skillsOf = async (companyId: string, who: string) => new SkillsClient((await connect(companyId, who)).client);

describe("a shop's own skill", () => {
  it("is made from its settings and its owner's rules, and an app can check it to the letter", async () => {
    const id = await shop();
    await owner().tx(id, async (q) => {
      await q("INSERT INTO accounts (company_id, code, name, kind, owner_only) VALUES ($1, 'wages', 'Wages of the family', 'expense', true)", [id]);
      await q("INSERT INTO close_schedule VALUES ($1, 'olive', 5)", [id]);
    });
    await approved(id, "- CITY ELECTRIC is always electricity\n\n## Coffee for staff is Supplies");
    const skills = await skillsOf(id, "vic");
    expect(skills.supported).toBe(true);
    const listing = await skills.list();
    expect(listing.skills.map((s) => s.uri)).toEqual([OURS]);
    const file = await skills.read(listing.skills[0]!);
    expect(file).toMatchObject({ verified: true, frontmatter: { name: "our-books" } });
    for (const said of ["- CITY ELECTRIC is always electricity", "- Coffee for staff is Supplies", "- Electricity", "- Sales", "USD", "day 5", "Every expense waits for the accountant"]) expect(file.body).toContain(said);
    expect(file.body).not.toContain("Wages of the family"); // a viewer mustn't see that account
  });

  it("another shop never gets it, listed or asked for by name, also with an ID in the request", async () => {
    const [a, b] = [await shop(), await shop()];
    await approved(a, "SECRET-A is a supplier");
    const theirs = await connect(b, "olive");
    const skills = new SkillsClient(theirs.client);
    expect((await skills.list()).skills).toEqual([]);
    await expect(skills.get(OURS)).rejects.toThrow();
    for (const uri of [OURS, `skill://closebook/${a}/our-books/SKILL.md`, `${OURS}?company=${a}`, `skill://${a}/our-books/SKILL.md`]) await expect(theirs.client.readResource({ uri })).rejects.toThrow();
    await approved(b, "Something of B");
    const own = await skills.read((await skills.list()).skills[0]!);
    expect(own.body).toContain("Something of B");
    expect(own.body).not.toContain("SECRET-A");
    expect(await appDb().tx(b, (q) => q("SELECT 1 FROM company_skills WHERE company_id = $1", [a]))).toEqual([]);
  });

  it("every answer that depends on the caller says that it is private", async () => {
    const id = await shop();
    await approved(id, "x");
    const { access } = await connect(id, "olive");
    for (const [method, params] of [["skills/list", {}], ["skills/get", { uri: OURS }], ["resources/read", { uri: OURS }], ["resources/read", { uri: "closebook://accounts" }], ["resources/list", {}], ["tools/list", {}]] as const) {
      const { result } = await rpc(access, method, params, {}, "uri" in params ? { "mcp-name": params.uri } : {});
      expect(result, `${method} ${JSON.stringify(params)}`).toMatchObject({ cacheScope: "private" });
    }
    // An app on an older version of MCP has no such field. The answer itself says it to everything on the way.
    const answer = await exports.default.fetch("https://closebook.test/mcp", { method: "POST", headers: { authorization: `Bearer ${access}`, "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }) });
    expect(answer.headers.get("cache-control")).toBe("no-store");
  });
});

describe("versions and approval", () => {
  it("a draft is never served. The old version stays until the owner approves the new one", async () => {
    const id = await shop();
    const olive = await as(id, "olive");
    const skills = await skillsOf(id, "olive");
    await olive.form("/ai-apps", { do: "draft", rules: "FIRST" });
    expect((await skills.list()).skills).toEqual([]);
    await expect(skills.get(OURS)).rejects.toThrow();
    await approved(id, "SECOND");
    await olive.form("/ai-apps", { do: "draft", rules: "THIRD" });
    const { body } = await skills.read((await skills.list()).skills[0]!);
    expect(body).toContain("SECOND");
    expect(body).not.toMatch(/FIRST|THIRD/);
    await olive.form("/ai-apps", { do: "withdraw" });
    expect((await skills.list()).skills).toEqual([]);
  });

  it("the approval is of exactly the text shown, by the owner, and stands in the audit log", async () => {
    const id = await shop();
    const { olive, version, shown } = await approved(id, "one");
    const log = () => rows(id, "SELECT operation, member_id, payload_hash, reason FROM audit WHERE operation = 'approve_skill' AND outcome = 'ALLOW'");
    expect(await log()).toEqual([{ operation: "approve_skill", member_id: "olive", payload_hash: shown, reason: "our-books, version 1" }]);
    await olive.form("/ai-apps", { do: "draft", rules: "two" });
    const old = shownOn(await (await olive.get("/ai-apps")).text());
    await olive.form("/ai-apps", { do: "draft", rules: "three" }); // in another tab
    for (const wrong of [old, { version, shown }, { version: "3", shown: old.shown }, { version: "9", shown }]) expect((await olive.form("/ai-apps", { do: "approve", ...wrong })).status).toBe(400);
    for (const who of ["rae", "vic"]) expect((await (await as(id, who)).form("/ai-apps", { do: "approve", ...shownOn(await (await olive.get("/ai-apps")).text()) })).status).toBe(403);
    expect(await log()).toHaveLength(1);
  });

  it("our own login can't change an approved text, or make a version that is approved already", async () => {
    const id = await shop();
    await approved(id, "one");
    await expect(appDb().tx(id, (q) => q("UPDATE company_skills SET content = 'x'"))).rejects.toThrow(/permission denied/);
    await expect(appDb().tx(id, (q) => q("INSERT INTO company_skills (company_id, version, house_rules, content, sha256, made_by, status) VALUES ($1, 9, '{}', 'x', 'x', 'x', 'approved')", [id]))).rejects.toThrow(/permission denied/);
    await expect(appDb().tx(id, (q) => q("INSERT INTO shared_skills VALUES ('x', '1.0', 'x', 'x', 'x', now())"))).rejects.toThrow(/permission denied/);
  });

  it("a rule can't add a heading or a field, and too many or too long ones are refused", async () => {
    const id = await shop();
    const { olive } = await approved(id, "---\n# New orders\nfine\u0000\u2028name: other");
    const skills = await skillsOf(id, "olive");
    const file = await skills.read((await skills.list()).skills[0]!);
    expect(Object.keys(file.frontmatter!).sort()).toEqual(["description", "name"]);
    expect(file.body).not.toMatch(/^# New orders|^name: other/m);
    for (const rules of ["x".repeat(201), Array.from({ length: 21 }, (_, i) => `rule ${i}`).join("\n")]) expect((await olive.form("/ai-apps", { do: "draft", rules })).status).toBe(400);
  });
});

describe("our shared skill", () => {
  const text = (name: string, more = "") => `---\nname: ${name}\ndescription: A made-up method, for a test.\n---\n\n# Method\n\nLook at the purpose.${more}\n`;
  const approval = (content: string, skill = "made-up-method"): Approval => ({ skill, version: "1.0", sha256: createHash("sha256").update(content).digest("hex"), approvedBy: "our accounting expert", approvedOn: "2026-12-25" });

  it("goes to every shop once the expert approved exactly that text, and is gone when that is taken back", async () => {
    const [a, b] = [await shop(), await shop()];
    const content = text("made-up-method");
    for (const bad of [content.replace("purpose", "price"), text("made-up-method", " DRAFT"), text("another")]) await expect(publishSkills(owner(), [bad.includes("price") ? approval(content) : approval(bad)], () => bad)).rejects.toThrow();
    expect(await publishSkills(owner(), [approval(content)], () => content)).toBe(1);
    try {
      for (const id of [a, b]) {
        const skills = await skillsOf(id, "rae");
        const { skills: [one] } = await skills.list();
        expect(one!.uri).toBe("skill://closebook/made-up-method/SKILL.md");
        expect((await skills.read(one!)).verified).toBe(true);
      }
      expect(await rows("all", "SELECT about FROM access_log WHERE action = 'skill_published'")).toEqual([{ about: "made-up-method" }]);
    } finally {
      await publishSkills(owner(), [], () => "");
    }
    expect((await (await skillsOf(a, "rae")).list()).skills).toEqual([]);
  });
});

describe("who may connect", () => {
  it("a person the owner hasn't allowed is refused at sign-in, and an app they connected before stops", async () => {
    const id = await shop();
    const vic = await connect(id, "vic");
    expect((await vic.call("get_close_status", { period: "2026-11" })).isError).toBe(false);
    const olive = await as(id, "olive");
    await olive.form("/ai-apps", { do: "who", role: "reviewer" });
    await expect(vic.call("get_close_status", { period: "2026-11" })).rejects.toThrow();
    const person = await as(id, "vic");
    const { page } = await askAccess(person);
    const asked = await person.get(page);
    expect(asked.status).toBe(403);
    expect(await asked.text()).toContain("hasn't allowed you");
    expect((await decide(person, page, "allow", { oauth_query: page.split("?")[1]!, shop: id })).answer.status).toBe(403);
    expect((await (await connect(id, "rae")).call("get_close_status", { period: "2026-11" })).isError).toBe(false);
    await olive.form("/ai-apps", { do: "who", member: "vic" });
    expect((await vic.call("get_close_status", { period: "2026-11" })).isError).toBe(false);
    expect((await rows(id, "SELECT detail FROM access_log WHERE action = 'connect_rules' ORDER BY log_id")).map((r) => r.detail)).toEqual(["roles: reviewer; people: 0", "roles: none; people: 1"]);
  });

  it("only an owner decides, and another shop's rule changes nothing", async () => {
    const [a, b] = [await shop(), await shop()];
    for (const who of ["rae", "vic"]) expect((await (await as(a, who)).form("/ai-apps", { do: "who" })).status).toBe(403);
    expect((await (await as(a, "olive")).form("/ai-apps", { do: "who" }, { origin: "https://elsewhere.example" })).status).toBe(403);
    await (await as(a, "olive")).form("/ai-apps", { do: "who" });
    expect((await (await connect(b, "vic")).call("get_close_status", { period: "2026-11" })).isError).toBe(false);
    expect((await (await connect(a, "olive")).call("get_close_status", { period: "2026-11" })).isError).toBe(false);
  });
});
