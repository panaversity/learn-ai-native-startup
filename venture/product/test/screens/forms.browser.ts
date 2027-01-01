// Why: what a real browser sends with one of our forms. A test that makes its own request can't show that.
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { type Browser, chromium } from "playwright";
import { afterAll, beforeAll, expect, it } from "vitest";
import { fromElsewhere, goTo, page as ourPage } from "../../src/html.ts";

let browser: Browser;
const servers: Server[] = [];
beforeAll(async () => { browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}); });
afterAll(async () => { await browser?.close(); for (const s of servers) s.close(); });

type Seen = { method: string; path: string; origin: string | undefined; referer: string | undefined };
/** A site made of our own pages. `body` is what its first page holds. */
async function site(body: (own: string) => string) {
  const seen: Seen[] = [];
  const server = createServer(async (req, res) => {
    seen.push({ method: req.method!, path: req.url!, origin: req.headers.origin, referer: req.headers.referer });
    const answer = req.url === "/moved" ? goTo("/approve/secret") : ourPage(200, "Ours", body(own));
    res.writeHead(answer.status, Object.fromEntries(answer.headers)).end(await answer.text());
  });
  servers.push(server);
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const own = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { own, seen };
}
const refused = (seen: Seen, base: string) => fromElsewhere(new Request(`${base}/`, { headers: { ...(seen.origin !== undefined && { origin: seen.origin }) } }), { BASE_URL: base } as Env);

it.each(["/sign-in", "/moved"])("our own form is taken, from %s", async (start) => {
  const { own, seen } = await site(() => `<form method="post" action="/send"><button>Send</button></form>`);
  const tab = await browser.newPage();
  await tab.goto(own + start);
  await Promise.all([tab.waitForURL(`${own}/send`), tab.click("button")]);
  const sent = seen.find((s) => s.method === "POST")!;
  expect(refused(sent, own)).toBe(false);
  await tab.close();
});

it("another site's form is refused, and never learns an address of ours", async () => {
  const seen: Seen[] = [];
  let ours = "";
  const other = createServer((req, res) => {
    seen.push({ method: req.method!, path: req.url!, origin: req.headers.origin, referer: req.headers.referer });
    res.writeHead(200, { "content-type": "text/html" }).end(`<form method="post" action="${ours}/send"><button>Send</button></form>`);
  });
  servers.push(other);
  await new Promise<void>((ready) => other.listen(0, "127.0.0.1", ready));
  const theirs = `http://127.0.0.1:${(other.address() as AddressInfo).port}`;
  const { own, seen: atOurs } = await site(() => `<a href="${theirs}/">Out</a>`);
  ours = own;

  const tab = await browser.newPage();
  await tab.goto(`${own}/approve/secret`);
  await Promise.all([tab.waitForURL(`${theirs}/`), tab.click("a")]);
  expect(seen[0]!.referer).toBeUndefined();
  await Promise.all([tab.waitForURL(`${own}/send`), tab.click("button")]);
  const sent = atOurs.filter((s) => s.method === "POST");
  expect(sent).toHaveLength(1);
  expect(refused(sent[0]!, own)).toBe(true);
  await tab.close();
});
