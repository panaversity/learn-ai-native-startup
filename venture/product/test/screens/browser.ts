// Why: what the browser tests share: a browser, a small AI app around our screen, and made-up answers.
import { readFileSync } from "node:fs";
import { build } from "esbuild";
import { type Browser, chromium, type Page } from "playwright";
import { expect } from "vitest";

export const TRICK = `<img src=x onerror="top.hacked=1;window.hacked=1"><script>window.hacked=1</script>`;
export const question = (id: string, more: object = {}) => ({ id, about: id, question: `What did ${id} buy?`, date: "2026-11-20", amount: "20.00", currency: "USD", reference: "CARD 4411", suggestion: null, draft: null, ...more });
export const asked = (questions: object[], more: object = {}) => ({ content: [{ type: "text", text: "Questions" }], structuredContent: { readAt: new Date().toISOString(), mayAnswer: true, more: 0, questions, ...more } });
export const month = (more: object = {}, ticket: string | null = "the-ticket", over: object = {}) => ({
  content: [{ type: "text", text: "Nothing is approved yet." }],
  structuredContent: { readAt: new Date().toISOString(), period: "2026-11", url: "https://closebook.test/approve/a.b", approval: {
    proposalId: "prop-1", title: "Closing 2026-11", reason: "a month is closed only with the reviewer's signature", bank: { opening: "1000.00", closing: "1200.00", currency: "USD" }, receipt: null, entryCount: 1, leftOut: 0, booked: [], bookedCount: 0,
    entries: [{ date: "2026-11-10", what: "INV-104 settled", from: "Sales", into: "Bank", amount: "300.00 USD" }], openLines: [{ line: "2026-11-20, 20.00 USD, CARD 4411", why: "No approved rule covers it" }], ...more }, ...over },
  ...(ticket && { _meta: { "closebook/screen": { ticket } } }),
});

let browser: Browser;
let hostScript: string;
export async function open() {
  browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  hostScript = (await build({ entryPoints: ["test/screens/host.ts"], bundle: true, format: "iife", write: false, define: { "process.env.NODE_ENV": '"production"' } })).outputFiles[0]!.text;
}
export const close = () => browser?.close();

type Calls = { name: string; args: any }[];
export async function show(tool: string, result: object, answer: (name: string, args: any) => object = () => ({ content: [{ type: "text", text: "ok" }] }), o: { width?: number; theme?: "light" | "dark" } = {}) {
  const page = await browser.newPage({ viewport: { width: o.width ?? 700, height: 1000 } });
  const [calls, heard, errors]: [Calls, { kind: string; value: any }[], string[]] = [[], [], []];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => { if (/^https?:/.test(r.url())) errors.push(`asked for ${r.url()}`); });
  await page.exposeFunction("callTool", (name: string, args: unknown) => (calls.push({ name, args }), answer(name, args)));
  await page.exposeFunction("heard", (kind: string, value: unknown) => void heard.push({ kind, value }));
  await page.setContent("<!doctype html><body style='margin:0'></body>");
  await page.addScriptTag({ content: hostScript });
  await page.evaluate(([html, first, theme]) => (globalThis as any).show(html, first, theme), [readFileSync("dist/screens/review.html", "utf8"), { tool, args: tool === "review_close" ? { period: "2026-11" } : {}, result }, o.theme ?? "light"] as const);
  return { page, screen: page.frameLocator("iframe"), calls, heard, errors };
}
export const until = async (ok: () => boolean) => { for (let i = 0; i < 100 && !ok(); i += 1) await new Promise((r) => setTimeout(r, 30)); expect(ok()).toBe(true); };
export const press = async (page: Page, key: string, times = 1) => { for (let i = 0; i < times; i += 1) await page.keyboard.press(key); };
