// Why: the screen in a real browser, in a sandbox like an AI app's: what a person sees, and what each click sends.
import { readFileSync } from "node:fs";
import { build } from "esbuild";
import { type Browser, chromium, type Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const TRICK = `<img src=x onerror="top.hacked=1;window.hacked=1"><script>window.hacked=1</script>`;
const question = (id: string, more: object = {}) => ({ id, about: id, question: `What did ${id} buy?`, date: "2026-11-20", amount: "20.00", currency: "USD", reference: "CARD 4411", suggestion: null, draft: null, ...more });
const asked = (questions: object[], more: object = {}) => ({ content: [{ type: "text", text: "Questions" }], structuredContent: { readAt: new Date().toISOString(), mayAnswer: true, more: 0, questions, ...more } });
const month = (more: object = {}, ticket: string | null = "the-ticket", over: object = {}) => ({
  content: [{ type: "text", text: "Nothing is approved yet." }],
  structuredContent: { readAt: new Date().toISOString(), period: "2026-11", url: "https://closebook.test/approve/a.b", approval: {
    proposalId: "prop-1", title: "Closing 2026-11", reason: "a month is closed only with the reviewer's signature", bank: { opening: "1000.00", closing: "1200.00", currency: "USD" }, receipt: null, entryCount: 1, leftOut: 0, booked: [], bookedCount: 0,
    entries: [{ date: "2026-11-10", what: "INV-104 settled", from: "Sales", into: "Bank", amount: "300.00 USD" }], openLines: [{ line: "2026-11-20, 20.00 USD, CARD 4411", why: "No approved rule covers it" }], ...more }, ...over },
  ...(ticket && { _meta: { "closebook/screen": { ticket } } }),
});

let browser: Browser;
let hostScript: string;
beforeAll(async () => {
  browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  hostScript = (await build({ entryPoints: ["test/screens/host.ts"], bundle: true, format: "iife", write: false, define: { "process.env.NODE_ENV": '"production"' } })).outputFiles[0]!.text;
});
afterAll(() => browser?.close());

type Calls = { name: string; args: any }[];
async function show(tool: string, result: object, answer: (name: string, args: any) => object = () => ({ content: [{ type: "text", text: "ok" }] }), o: { width?: number; theme?: "light" | "dark" } = {}) {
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
const until = async (ok: () => boolean) => { for (let i = 0; i < 100 && !ok(); i += 1) await new Promise((r) => setTimeout(r, 30)); expect(ok()).toBe(true); };
const press = async (page: Page, key: string, times = 1) => { for (let i = 0; i < times; i += 1) await page.keyboard.press(key); };

describe("the owner's questions", () => {
  it("chooses nothing in advance, saves each choice, and sends only what was chosen", async () => {
    const { screen, calls, heard } = await show("list_open_questions", asked([question("q1", { suggestion: { answer: "cleaning cloths", why: "You said this on 2026-10-20" } }), question("q2"), question("q3")]),
      (name) => (name === "list_open_questions" ? asked([question("q3")]) : { content: [{ type: "text", text: "The answer is noted." }], structuredContent: { taken: true } }));
    await screen.getByText("You said this on 2026-10-20").waitFor();
    expect(await screen.getByRole("radio", { checked: true }).count()).toBe(0);
    const send = screen.getByRole("button", { name: /Send/ });
    expect(await send.isDisabled()).toBe(true);
    await screen.getByRole("radio", { name: /cleaning cloths/ }).check();
    await screen.getByRole("group", { name: /q2/ }).getByRole("radio", { name: /another|write/i }).check();
    await screen.getByRole("textbox", { name: /answer/i }).fill("a kettle");
    await until(() => calls.some((c) => c.name === "save_review_draft" && c.args.text === "a kettle"));
    expect(calls.every((c) => c.name === "save_review_draft")).toBe(true); // nothing is sent yet
    await send.click();
    await screen.getByText("q3 buy", { exact: false }).waitFor();
    await until(() => calls.at(-1)!.name === "list_open_questions");
    expect(calls.filter((c) => c.name === "answer_question").map((c) => c.args)).toEqual([{ questionId: "q1", answer: "cleaning cloths" }, { questionId: "q2", answer: "a kettle" }]);
    await screen.getByRole("status").getByText(/2 answers/i).waitFor();
    await until(() => heard.some((h) => h.kind === "context"));
    expect(JSON.stringify(heard)).not.toContain("kettle"); // the chat hears that it happened, not what was said
  });

  it("goes on with a review started elsewhere, and says when an answer wasn't taken", async () => {
    const { screen, calls } = await show("list_open_questions", asked([question("q1", { draft: { choice: "change", text: "half an answer" } })]),
      (name) => (name === "list_open_questions" ? asked([question("q1", { draft: { choice: "change", text: "half an answer" } })]) : { content: [{ type: "text", text: "Not taken: the month moved on." }], isError: true }));
    expect(await screen.getByRole("textbox").inputValue()).toBe("half an answer");
    await screen.getByRole("button", { name: /Send/ }).click();
    await screen.getByRole("alert").getByText(/the month moved on/).waitFor();
    expect(calls.some((c) => c.name === "answer_question")).toBe(true);
  });

  it("someone who may not answer sees the questions and no controls", async () => {
    const { screen } = await show("list_open_questions", asked([question("q1")], { mayAnswer: false }));
    await screen.getByText("What did q1 buy?").waitFor();
    expect(await screen.getByRole("radio").count()).toBe(0);
    expect(await screen.getByRole("button", { name: /Send/ }).count()).toBe(0);
  });
});

describe("the accountant's month", () => {
  it("shows what is open first, asks once more, and sends the ticket with the decision", async () => {
    const { screen, calls, page } = await show("review_close", month(), () => ({ content: [{ type: "text", text: "Signed." }], structuredContent: { status: "APPROVED" } }));
    await screen.getByText("INV-104 settled").waitFor();
    const [open, entry] = await Promise.all([screen.getByText("No approved rule covers it").boundingBox(), screen.getByText("INV-104 settled").boundingBox()]);
    expect(open!.y).toBeLessThan(entry!.y);
    await screen.getByRole("textbox", { name: /note/i }).fill("fine");
    await screen.getByRole("spinbutton", { name: /how many minutes/i }).fill("25");
    await screen.getByRole("button", { name: "Approve and sign" }).click();
    expect(calls).toEqual([]);
    await screen.getByRole("button", { name: /Yes, sign 2026-11/ }).dblclick();
    await screen.getByRole("status").getByText(/approved/i).waitFor();
    expect(calls).toEqual([{ name: "decide_close", args: { proposalId: "prop-1", decision: "approve", note: "fine", minutes: 25, ticket: "the-ticket" } }]);
    expect(await screen.getByRole("button", { name: /sign|Send back/ }).count()).toBe(0);
    await page.close();
  });

  it("without a ticket there is no button, only the way to our page", async () => {
    const { screen, heard } = await show("review_close", month({ leftOut: 40, entryCount: 41 }, null));
    await screen.getByText(/40 more/).waitFor();
    expect(await screen.getByRole("button", { name: /Approve/ }).count()).toBe(0);
    await screen.getByRole("button", { name: /Open the full list/ }).click();
    await until(() => heard.some((h) => h.kind === "link" && h.value === "https://closebook.test/approve/a.b"));
  });

  it("an app that may not sign shows the month whole, with what was recorded during it, and leads to our page", async () => {
    const { screen } = await show("review_close", month({ booked: [{ date: "2026-11-25", what: "Metro Flour: cloths", from: "Cash", into: "Supplies", amount: "42.50 USD" }], bookedCount: 1 }, null));
    await screen.getByRole("heading", { name: "Recorded during the month: 1" }).waitFor();
    await screen.getByText("Metro Flour: cloths").waitFor();
    expect(await screen.getByRole("button", { name: /Approve/ }).count()).toBe(0);
    await screen.getByRole("button", { name: "Open our page to sign" }).waitFor();
  });

  it("an old screen reads again before anyone can sign", async () => {
    const { screen, calls } = await show("review_close", month({}, "old-ticket", { readAt: new Date(Date.now() - 3_600_000).toISOString() }), () => month({ entries: [{ date: "2026-11-11", what: "newer entry", from: "Sales", into: "Bank", amount: "1.00 USD" }] }, "new-ticket"));
    await screen.getByText("newer entry").waitFor();
    expect(calls).toEqual([{ name: "review_close", args: { period: "2026-11" } }]);
  });

  it("a refusal is shown in words, and the month can be tried again", async () => {
    const { screen } = await show("review_close", month(), () => ({ content: [{ type: "text", text: "Refused, STOPPED: work is paused." }], isError: true }));
    await screen.getByRole("button", { name: "Send back" }).click();
    await screen.getByRole("alert").getByText(/work is paused/).waitFor();
    expect(await screen.getByRole("button", { name: "Send back" }).isEnabled()).toBe(true);
  });
});

describe("safe, and usable by everyone", () => {
  it("text from records is shown, never run", async () => {
    for (const [tool, result] of [
      ["list_open_questions", asked([question(TRICK, { reference: TRICK, question: TRICK, suggestion: { answer: TRICK, why: TRICK }, draft: { choice: "change", text: TRICK } })])],
      ["review_close", month({ title: TRICK, reason: TRICK, entries: [{ date: TRICK, what: TRICK, from: TRICK, into: TRICK, amount: TRICK }], booked: [{ date: TRICK, what: TRICK, from: TRICK, into: TRICK, amount: TRICK }], bookedCount: 1, openLines: [{ line: TRICK, why: TRICK }] })],
    ] as const) {
      const { page, screen, errors } = await show(tool, result);
      await screen.getByText("<script>window.hacked=1</script>", { exact: false }).first().waitFor();
      expect(await screen.locator("img, main script").count()).toBe(0);
      for (const frame of page.frames()) expect(await frame.evaluate("window.hacked")).toBeUndefined();
      expect(errors).toEqual([]);
    }
  });

  it("works with the keyboard alone, with a focus that can be seen", async () => {
    const { page, screen, calls } = await show("list_open_questions", asked([question("q1", { suggestion: { answer: "cleaning cloths", why: "before" } })]));
    await screen.getByRole("radio").first().waitFor();
    await press(page, "Tab");
    const outline = await screen.locator(":focus").evaluate((el) => { const s = getComputedStyle(el); return `${s.outlineStyle} ${s.outlineWidth}`; });
    expect(outline).toMatch(/^solid [23]px$/);
    await press(page, "Space");
    await press(page, "Tab");
    await press(page, "Enter");
    await until(() => calls.some((c) => c.name === "answer_question" && c.args.answer === "cleaning cloths"));
  });

  it("names every control", async () => {
    for (const [tool, result] of [["list_open_questions", asked([question("q1", { draft: { choice: "change", text: "x" } })])], ["review_close", month()]] as const) {
      const { screen } = await show(tool, result);
      await screen.getByRole("button").first().waitFor();
      for (const control of await screen.locator("button, input, textarea").all()) expect(await control.evaluate((el: any) => (el.labels?.[0]?.textContent || el.getAttribute("aria-label") || el.textContent || "").trim())).not.toBe("");
      expect(await screen.getByRole("heading", { level: 1 }).count()).toBe(1);
    }
  });

  it("fits a phone", async () => {
    for (const [tool, result] of [["list_open_questions", asked([question("q1", { suggestion: { answer: "w".repeat(60), why: "before" } })])], ["review_close", month({ entries: [{ date: "2026-11-10", what: "x".repeat(90), from: "Paid, not yet on the bank statement", into: "Electricity", amount: "123456789.00 USD" }] })]] as const) {
      const { screen } = await show(tool, result, undefined, { width: 320 });
      await screen.getByRole("button").first().waitFor();
      expect(await screen.locator("html").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
  });

  it("takes the app's colours, also when they change", async () => {
    const { page, screen } = await show("review_close", month(), undefined, { theme: "dark" });
    const colours = () => screen.locator("body").evaluate((el) => { const s = getComputedStyle(el); return [s.color, s.backgroundColor]; });
    await screen.getByText("INV-104 settled").waitFor();
    expect(await colours()).toEqual(["rgb(250, 250, 240)", "rgb(30, 30, 30)"]);
    await page.evaluate(() => (globalThis as any).retheme("light"));
    await until(() => true);
    await expect.poll(colours).toEqual(["rgb(20, 20, 30)", "rgb(255, 255, 250)"]);
  });
});
