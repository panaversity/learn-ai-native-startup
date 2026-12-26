// Why: where the owner reads what their people's AI apps will be told, approves it, and says who may connect one.
import { connectRules, setConnectRules } from "../connect-rules.ts";
import { database } from "../db.ts";
import { openDoor } from "../doors.ts";
import { escape, fromElsewhere, goTo, page, signInFirst } from "../html.ts";
import { may, type Role } from "../roles.ts";
import { visitorOf } from "../tenant.ts";
import { approve, draft, MOST_RULES, render, RULE_LENGTH, rulesFrom, versions, withdraw } from "./company.ts";

const home = '<p><a href="/ai-apps">Back</a></p>';
const sorry = (why: string) => page(400, "That didn't work", `<p>${escape(why)}</p>${home}`);
const form = (what: string, inside: string, button: string) => `<form method="post"><input type="hidden" name="do" value="${what}">${inside}<button>${button}</button></form>`;
const OTHERS: Role[] = ["reviewer", "viewer"]; // an owner always may

export async function aiAppsPage(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "POST") return new Response("Not allowed", { status: 405 });
  if (request.method === "POST" && fromElsewhere(request, env)) return page(403, "Nothing was changed", "<p>This came from another site.</p>");
  const visitor = await visitorOf(request, env);
  if (visitor.kind === "stranger") return signInFirst("/ai-apps");
  if (visitor.kind !== "member") return page(403, "AI apps", '<p>Open a shop first.</p><p><a href="/">Home</a></p>');
  const { caller, role } = visitor.tenant;
  if (!may(role, "manage_ai_apps")) {
    await openDoor(env).refuse(caller, "manage_ai_apps", "NOT_PERMITTED", "You aren't allowed to do this");
    return page(403, "AI apps", '<p>Only an owner can do this.</p><p><a href="/">Home</a></p>');
  }
  const db = database(env.DATABASE_URL);
  if (request.method === "GET") {
    const { all, rules, people, now } = await db.tx(caller.companyId, async (q) => {
      const all = await versions(q);
      return { all, rules: await connectRules(q), people: await q<{ member_id: string; email: string | null; role: Role }>("SELECT member_id, email, role FROM members WHERE active AND role <> 'owner' ORDER BY email"), now: await render(q, all[0]?.house_rules ?? []) };
    });
    const [newest] = all;
    const served = all.find((v) => v.status === "approved");
    return page(200, "AI apps in this shop", `
<h2>What they are told about this shop</h2>
<p>${served ? `Version ${served.version} is given to the AI apps of everyone in this shop, and to no other shop.` : "Nothing yet. Make a version and approve it."} It helps an app to use your categories and rules. It gives nobody more rights.</p>
${served ? `<details><summary>Read version ${served.version}</summary><pre>${escape(served.content)}</pre></details>${form("withdraw", "", "Stop giving it")}` : ""}
${newest?.status === "draft" ? `<h3>Version ${newest.version} waits for you</h3><p>No app gets it before you approve it.</p><pre>${escape(newest.content)}</pre>${form("approve", `<input type="hidden" name="version" value="${newest.version}"><input type="hidden" name="shown" value="${newest.sha256}">`, `Approve version ${newest.version}`)}` : ""}
${newest && newest.content !== now ? "<p><strong>Your accounts or settings have changed since the last version.</strong> Make a new one to pass that on.</p>" : ""}
<h3>Make a new version</h3>${form("draft", `<label>Your own rules, one on each line. Don't write a person's name or a password: everyone in this shop who connects an app can read them.<textarea name="rules" rows="6" maxlength="${MOST_RULES * (RULE_LENGTH + 1)}">${escape((newest?.house_rules ?? []).join("\n"))}</textarea></label>`, "Make a version to read")}
<h2>Who may connect an app</h2><p>Owners always may. This also holds for apps that are connected already.</p>
${form("who", `${OTHERS.map((r) => `<label><input type="checkbox" name="role" value="${r}"${rules.roles.includes(r) ? " checked" : ""}> Everyone who is a ${r}</label>`).join("")}${people.map((p) => `<label><input type="checkbox" name="member" value="${escape(p.member_id)}"${rules.members.includes(p.member_id) ? " checked" : ""}> ${escape(p.email ?? p.member_id)} (${p.role})</label>`).join("")}`, "Save")}
<p><a href="/">Home</a></p>`);
  }

  const sent = await request.formData();
  const field = (name: string) => String(sent.get(name) ?? "");
  switch (field("do")) {
    case "draft": {
      const rules = rulesFrom(field("rules"));
      if (rules.length > MOST_RULES || rules.some((r) => r.length > RULE_LENGTH)) return sorry(`At most ${MOST_RULES} rules, each of at most ${RULE_LENGTH} characters.`);
      await db.tx(caller.companyId, (q) => draft(q, caller, rules));
      return goTo("/ai-apps");
    }
    case "approve":
      return (await db.tx(caller.companyId, (q) => approve(q, caller, Number(field("version")) || 0, field("shown")))) ? goTo("/ai-apps") : sorry("There is a newer version, or this one was changed or decided already. Read it again.");
    case "withdraw":
      await db.tx(caller.companyId, (q) => withdraw(q, caller));
      return goTo("/ai-apps");
    case "who": {
      const roles = OTHERS.filter((r) => sent.getAll("role").includes(r));
      await db.tx(caller.companyId, (q) => setConnectRules(q, caller, { roles, members: sent.getAll("member").map(String).slice(0, 200) }));
      return goTo("/ai-apps");
    }
    default: return sorry("Nothing was chosen.");
  }
}
