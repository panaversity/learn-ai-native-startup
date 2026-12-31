// Why: fills the demo with one made-up shop, through the same pages a person uses, so that only the talking is left.
// It plays two made-up people: Olive, who owns the shop, and Rae, who checks its books.
import { readFileSync } from "node:fs";

export const OLIVE = "olive@example.com";
const RAE = "rae@example.com";
/** The made-up shops. The founder made up the one in Pakistan, on 31 December 2026: a phone shop with three bills missing. */
export const SHOPS = {
  olive: { name: "Olive Shop", currency: "USD", files: "demo", opening: "2000.00", closing: "5322.20" },
  mobile: { name: "Made-up Mobile Shop A", currency: "PKR", files: "demo/mobile-shop", opening: "300000.00", closing: "174250.00" },
};
const MONTH = "2026-11";

/** Gives the next email to someone that this script hasn't read yet. */
export type NextLetter = (to: string, about: RegExp) => Promise<string>;

/** One person's browser: it keeps cookies and follows our own redirects. */
function browser(base: string) {
  const jar = new Map<string, string>();
  return async function go(path: string, fields?: Record<string, string> | FormData | { json: unknown }): Promise<{ status: number; text: string }> {
    const cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
    const init: RequestInit = { redirect: "manual", headers: { cookie } };
    if (fields instanceof FormData) Object.assign(init, { method: "POST", body: fields });
    else if (fields && "json" in fields) Object.assign(init, { method: "POST", body: JSON.stringify(fields.json), headers: { cookie, "content-type": "application/json" } });
    else if (fields) Object.assign(init, { method: "POST", body: new URLSearchParams(fields as Record<string, string>) });
    const r = await fetch(base + path, init);
    for (const c of r.headers.getSetCookie()) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(c)!;
      if (value) jar.set(name!, value); else jar.delete(name!);
    }
    const to = r.headers.get("location");
    if (to && r.status < 400) return go(new URL(to, base).pathname);
    return { status: r.status, text: await r.text() };
  };
}
type Go = ReturnType<typeof browser>;

const must = (what: string, ok: boolean) => { if (!ok) throw new Error(`The made-up shop couldn't be filled: ${what}. Fill it by hand with docs/demo.md, or start again with --fresh`); };

async function signIn(go: Go, email: string, letter: NextLetter) {
  must(`a code for ${email}`, (await go("/sign-in", { email })).status === 200);
  const code = /\b\d{6}\b/.exec(await letter(email, /code/i))?.[0] ?? "";
  must(`${email} signs in`, (await go("/sign-in", { email, code })).text.includes(`Signed in as ${email}`));
}

export async function fillShop(base: string, letter: NextLetter, start = true, papers = false, shop = SHOPS.olive): Promise<void> {
  const SHOP = shop.name;
  const [olive, rae] = [browser(base), browser(base)];
  await signIn(olive, OLIVE, letter);
  let home = (await olive("/")).text;
  if (!home.includes(`<h1>${SHOP}</h1>`)) {
    must("the shop", !home.includes(`Open ${SHOP}`)); // it exists, and another one is open
    home = (await olive("/company", { name: SHOP, currency: shop.currency })).text;
    must("the shop", home.includes(SHOP));
  }
  if (papers) for (const name of ["expense-policy", "supplier-notes", "accountant-letter"]) {
    const paper = new FormData();
    paper.set("name", name);
    paper.set("text", readFileSync(`evals/retrieval/harbour/${name}.md`, "utf8"));
    must(`the paper ${name}`, (await olive("/documents", paper)).status === 200);
  }
  if (home.includes(RAE)) return; // filled the last time
  must("the invitation", (await olive("/invite", { email: RAE, role: "reviewer" })).status === 200);
  const invitation = /\/invitation\/[\w-]+/.exec(await letter(RAE, /\/invitation\//))![0];
  await signIn(rae, RAE, letter);
  must("Rae joins", (await rae(invitation, {})).text.includes(SHOP));

  const records = new FormData();
  for (const [name, value] of Object.entries({ banks: "1", period: MONTH, opening: shop.opening, closing: shop.closing })) records.set(name, value);
  for (const [name, file] of Object.entries({ bank: "bank-lines", accounts: "accounts", documents: "papers" })) records.set(name, new Blob([readFileSync(`${shop.files}/${file}.csv`)], { type: "text/csv" }), `${file}.csv`);
  must("the records", (await olive("/records", records)).text.includes("Sent to your accountant"));
  const approval = /\/approve\/[\w.-]+/.exec(await letter(RAE, /\/approve\//))![0];
  const payloadHash = /name="payloadHash"[^>]*value="([^"]+)"/.exec((await rae(approval)).text)?.[1] ?? "";
  must("Rae checks them", (await rae(approval, { decision: "approve", payloadHash, note: "", minutes: "1" })).text.includes("Approved"));
  await letter(OLIVE, /You can start the close/); // the records reach the books a moment after the yes
  if (!start) return;
  must("the close starts", (await olive("/api/v1/closes", { json: { period: MONTH } })).status < 300);
  await letter(OLIVE, /What did this payment buy/); // it asked her, so the month is ready to talk about
}
