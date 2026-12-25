// Why: where an owner lets us into their shop's QuickBooks, comes back from there, and takes it away again.
import { openDoor } from "../../doors.ts";
import { fromElsewhere, goTo, page, signInFirst } from "../../html.ts";
import { openQuickBooksState, signLink } from "../../links.ts";
import { logFailure } from "../../log.ts";
import { disconnect, keepTokens } from "../../platform/connections.ts";
import { may } from "../../roles.ts";
import { visitorOf } from "../../tenant.ts";
import { firstTokens, giveBack, quickBooksOn, SIGN_IN } from "./client.ts";

const MINUTES = 10;
const no = (why: string, status = 400) => page(status, "QuickBooks", `<p>${why}</p><p><a href="/keys">Back to keys</a></p>`);

export async function quickBooksPage(request: Request, env: Env): Promise<Response> {
  if (!quickBooksOn(env)) return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  const coming = url.pathname === "/quickbooks/back";
  if (request.method !== (coming ? "GET" : "POST")) return new Response("Not allowed", { status: 405 });
  if (!coming && fromElsewhere(request, env)) return page(403, "Nothing was changed", "<p>This came from another site.</p>");
  const visitor = await visitorOf(request, env);
  if (visitor.kind === "stranger") return signInFirst("/keys");
  if (visitor.kind !== "member") return no("Open a shop first.", 403);
  const { caller, role } = visitor.tenant;
  const { companyId, memberId } = caller;
  if (!may(role, "manage_keys")) {
    await openDoor(env).refuse(caller, "manage_keys", "NOT_PERMITTED", "You aren't allowed to do this");
    return no("Only an owner can do this.", 403);
  }
  const back = `${env.BASE_URL}/quickbooks/back`;
  if (!coming) {
    if (String((await request.formData()).get("do")) === "end") {
      await giveBack(env, companyId).catch((error: unknown) => logFailure("QuickBooks wasn't told that we gave its key back", error));
      return (await disconnect(env, companyId, "quickbooks", memberId)) ? goTo("/keys") : no("It isn't connected.");
    }
    const state = await signLink(env.LINK_SECRET, { companyId, memberId, quickBooksUntil: Date.now() + MINUTES * 60_000 });
    const there = `${SIGN_IN}?${new URLSearchParams({ client_id: env.QUICKBOOKS_CLIENT_ID, response_type: "code", scope: "com.intuit.quickbooks.accounting", redirect_uri: back, state })}`;
    return page(200, "Connect QuickBooks", `<p>QuickBooks will ask you to sign in and to choose one company. Choose this shop's.</p>
<p>We read its accounts, invoices, bills and entries. We add an entry only after your accountant approved it. We don't change or delete what is there.</p><p><a href="${there.replaceAll("&", "&amp;")}" rel="noreferrer">Go to QuickBooks</a></p><p><a href="/keys">Not now</a></p>`);
  }
  // Who asked is in what we signed, and it must be who is here now, in the same shop.
  const state = await openQuickBooksState(env.LINK_SECRET, url.searchParams.get("state") ?? "");
  if (!state || state.companyId !== companyId || state.memberId !== memberId || Date.now() > state.quickBooksUntil) return no("This didn't begin here, or it took too long. Please start again.");
  const [code, account] = [url.searchParams.get("code"), url.searchParams.get("realmId")];
  if (!code || !account || !/^\d{1,30}$/.test(account)) return no("QuickBooks didn't let us in. Nothing was connected.");
  if (!(await keepTokens(env, companyId, memberId, "quickbooks", await firstTokens(env, account, code, back)))) return no("That QuickBooks company belongs to another shop here. Nothing was connected.", 409);
  return goTo("/keys");
}
