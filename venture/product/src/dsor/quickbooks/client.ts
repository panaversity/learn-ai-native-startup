// Why: talks to one shop's QuickBooks Online. The address holds that shop's own account number, read from its own
// connection. An answer that didn't come is never a "no": only the ledger's lookup by key says what happened.
import type { Caller } from "../port.ts";
import { type Tokens, tokensOf } from "../../platform/connections.ts";

export const net = { fetch: (url: string, init: RequestInit) => fetch(url, init), wait: (ms: number) => new Promise<void>((r) => setTimeout(r, ms)) }; // a test replaces them
export const SIGN_IN = "https://appcenter.intuit.com/connect/oauth2";
const TOKENS = "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer";
const REVOKE = "https://developer.api.intuit.com/v2/oauth2/tokens/revoke";
const HOSTS = { sandbox: "https://sandbox-quickbooks.api.intuit.com", production: "https://quickbooks.api.intuit.com" } as const;
const PATIENCE_MS = 20_000;
const PAGE = 1000; // the most one question may return

/** They read it and said no. Nothing changed there. */
export class SaidNo extends Error {}
/** The owner must connect it again. */
export class NotConnected extends Error { constructor() { super("QuickBooks isn't connected. An owner can connect it on the page for keys"); } }

export const quickBooksOn = (env: Env): boolean => (env.QUICKBOOKS as string) in HOSTS;
const basic = (env: Env) => `Basic ${Buffer.from(`${env.QUICKBOOKS_CLIENT_ID}:${env.QUICKBOOKS_CLIENT_SECRET}`).toString("base64")}`;
async function tokens(env: Env, account: string, form: Record<string, string>): Promise<Tokens> {
  const answer = await net.fetch(TOKENS, { method: "POST", signal: AbortSignal.timeout(PATIENCE_MS), headers: { authorization: basic(env), accept: "application/json", "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(form).toString() });
  if (answer.status === 400 || answer.status === 401) throw new NotConnected(); // the owner took it back, or it wasn't used for too long
  if (!answer.ok) throw new Error(`QuickBooks gave no tokens: ${answer.status}`);
  const t = (await answer.json()) as { access_token: string; refresh_token: string; expires_in: number };
  return { account, access: t.access_token, refresh: t.refresh_token, until: Date.now() + t.expires_in * 1000 };
}
export const firstTokens = (env: Env, account: string, code: string, back: string) => tokens(env, account, { grant_type: "authorization_code", code, redirect_uri: back });
const renew = (env: Env) => (old: Tokens) => tokens(env, old.account, { grant_type: "refresh_token", refresh_token: old.refresh });

/** Tells them that we no longer need it. It ends here whether they hear it or not. */
export async function giveBack(env: Env, companyId: string): Promise<void> {
  const mine = await tokensOf(env, companyId, "quickbooks", async (t) => t);
  if (mine) await net.fetch(REVOKE, { method: "POST", signal: AbortSignal.timeout(PATIENCE_MS), headers: { authorization: basic(env), "content-type": "application/json" }, body: JSON.stringify({ token: mine.refresh }) }).then((r) => r.body?.cancel(), () => undefined);
}

type Json = Record<string, unknown>;
export class QuickBooks {
  constructor(private readonly env: Env) {}

  private async call(caller: Caller, path: string, body?: unknown): Promise<Json> {
    if (!quickBooksOn(this.env)) throw new NotConnected();
    let stale: string | undefined;
    for (let tries = 0; ; tries += 1) {
      const mine: Tokens | null = await tokensOf(this.env, caller.companyId, "quickbooks", renew(this.env), stale);
      if (!mine || !/^\d+$/.test(mine.account)) throw new NotConnected();
      const answer = await net.fetch(`${HOSTS[this.env.QUICKBOOKS as unknown as keyof typeof HOSTS]}/v3/company/${mine.account}/${path}${path.includes("?") ? "&" : "?"}minorversion=75`, {
        method: body ? "POST" : "GET", signal: AbortSignal.timeout(PATIENCE_MS), redirect: "error",
        headers: { authorization: `Bearer ${mine.access}`, accept: "application/json", ...(body !== undefined && { "content-type": "application/json" }) }, ...(body !== undefined && { body: JSON.stringify(body) }),
      });
      if (answer.ok) return (await answer.json()) as Json;
      await answer.body?.cancel(); // their words could name a customer, so they are never shown or logged
      // These two weren't worked on at all, so asking again repeats nothing.
      if (answer.status === 401 && !stale) { stale = mine.access; continue; }
      if (answer.status === 429 && tries < 3) { await net.wait(Math.min(Number(answer.headers.get("retry-after")) || 2 ** tries * 2, 30) * 1000); continue; }
      if (answer.status === 400) throw new SaidNo("QuickBooks didn't accept it");
      if (answer.status === 401 || answer.status === 403) throw new NotConnected();
      throw new Error(`QuickBooks answered ${answer.status}`);
    }
  }

  /** Every row, a thousand at a time. `where` is made by us, with values through `quoted`. */
  async all<T>(caller: Caller, entity: string, where = ""): Promise<T[]> {
    const rows: T[] = [];
    for (;;) {
      const said = await this.call(caller, `query?query=${encodeURIComponent(`select * from ${entity}${where && ` where ${where}`} startposition ${rows.length + 1} maxresults ${PAGE}`)}`);
      const page = ((said.QueryResponse as Json | undefined)?.[entity] as T[] | undefined) ?? [];
      rows.push(...page);
      if (page.length < PAGE) return rows;
    }
  }
  report(caller: Caller, name: string, query: Record<string, string>): Promise<Json> { return this.call(caller, `reports/${name}?${new URLSearchParams(query)}`); }
  /** `requestId` lets them recognize the same request if it comes again. */
  create(caller: Caller, entity: string, body: unknown, requestId: string): Promise<Json> { return this.call(caller, `${entity.toLowerCase()}?requestid=${requestId}`, body); }
}
export const quoted = (value: string) => `'${value.replaceAll("\\", "\\\\").replaceAll("'", "\\'")}'`;
