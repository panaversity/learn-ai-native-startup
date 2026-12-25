// Why: the overview's parts in a real browser: what is seen, what a click calls, and whether everyone can use it.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asked, close, month, open, press, question, show, TRICK, until } from "./browser.ts";

beforeAll(open);
afterAll(close);

const facts = { source: "the shop's books for 2026-11", gaps: ["3 bank lines not booked yet, so not counted"] };
const PARTS = [
  { part: "figure", title: "Profit", ...facts, period: "2026-11", amount: "-225.25", closed: false, against: { period: "2026-10", amount: "10.00", change: "-235.25" } },
  { part: "comparison", title: "Spending by category", ...facts, period: "2026-11", against: "2026-10", total: "530.30", closed: false, rows: [{ name: "Wages", amount: "500.00", before: null }, { name: "Ingredients", amount: "30.30", before: "10.00" }] },
  { part: "trend", title: "Profit", ...facts, gaps: [], points: [{ period: "2026-09", amount: null, closed: false }, { period: "2026-10", amount: "10.00", closed: true }, { period: "2026-11", amount: "-225.25", closed: false }] },
  { part: "status_board", title: "The months", ...facts, gaps: [], months: [{ period: "2026-10", status: "closed", says: "It is closed and signed", jobId: "j1" }, { period: "2026-11", status: "waiting_review", says: "It waits for the accountant to check and sign", jobId: "j2" }] },
  { part: "to_do", title: "Questions for the owner", ...facts, gaps: [], kind: "open_questions", count: 12, items: [{ id: "q1", label: "What did CARD 4411 buy?", detail: "2026-11-20, 20.00 USD" }] },
  { part: "to_do", title: "Months to sign", ...facts, gaps: [], kind: "months_to_sign", count: 1, items: [{ id: "2026-11", label: "Check and sign 2026-11", detail: "until 2026-12-20" }] },
  { part: "not_shown", title: "Months to sign", why: "A viewer may not do review_close" },
];
const ASKED = { parts: [{ part: "figure", show: "profit", period: "2026-11" }] };
const overview = (parts: object[] = PARTS) => ({ content: [{ type: "text", text: "Overview" }], structuredContent: { readAt: new Date().toISOString(), currency: "USD", asked: ASKED, parts } });
const answer = (name: string) => (name === "list_open_questions" ? asked([question("q1")]) : name === "review_close" ? month() : name === "get_job_status" ? { content: [{ type: "text", text: "x" }], structuredContent: { message: "Waiting for the accountant to check and sign 2026-11." } } : overview());

describe("the overview", () => {
  it("shows every part with its source, and what is not known as not known", async () => {
    const { screen, errors } = await show("show_dashboard", overview(), answer);
    for (const text of ["-225.25 USD", "Change: -235.25 USD.", "In all: 530.30 USD.", "Not shown: A viewer may not do review_close.", "11 more come after these."]) await screen.getByText(text, { exact: false }).first().waitFor();
    expect(await screen.getByText("3 bank lines not booked yet, so not counted.").count()).toBe(2);
    await screen.getByText("The numbers").click();
    expect(await screen.getByRole("row", { name: /2026-09 not known no/ }).count()).toBe(1);
    expect(errors).toEqual([]);
  });

  it("a click is a tool call, opens the review screen, and there is a way back", async () => {
    const { screen, calls } = await show("show_dashboard", overview(), answer);
    await screen.getByRole("button", { name: "Open: What did CARD 4411 buy?" }).click();
    await screen.getByText("What did q1 buy?").waitFor();
    await screen.getByRole("button", { name: "Back to the overview" }).click();
    await screen.getByRole("button", { name: "Open: Check and sign 2026-11" }).click();
    await screen.getByRole("button", { name: "Approve and sign" }).waitFor();
    expect(calls).toEqual([{ name: "list_open_questions", args: {} }, { name: "show_dashboard", args: ASKED }, { name: "review_close", args: { period: "2026-11" } }]);
  });

  it("a running month tells where it stands now, and a refusal is said and changes nothing", async () => {
    const { screen, calls } = await show("show_dashboard", overview(), (name) => (name === "review_close" ? { content: [{ type: "text", text: "Refused, NOT_PERMITTED: no." }], isError: true } : answer(name)));
    expect(await screen.getByRole("button", { name: /Look at/ }).count()).toBe(1); // a closed month has nothing to follow
    await screen.getByRole("button", { name: "Look at 2026-11 now" }).click();
    await screen.getByRole("status").getByText("Waiting for the accountant to check and sign 2026-11.").waitFor();
    expect(calls).toEqual([{ name: "get_job_status", args: { jobId: "j2" } }]);
    await screen.getByRole("button", { name: "Open: Check and sign 2026-11" }).click();
    await screen.getByRole("alert").getByText(/NOT_PERMITTED/).waitFor();
    await screen.getByRole("heading", { name: "Overview" }).waitFor();
  });

  it("text from records is shown, never run", async () => {
    const { page, screen, errors } = await show("show_dashboard", overview([
      { ...PARTS[1]!, title: TRICK, source: TRICK, gaps: [TRICK], rows: [{ name: TRICK, amount: "1.00", before: null }] },
      { ...PARTS[4]!, items: [{ id: TRICK, label: TRICK, detail: TRICK }] }, { part: "not_shown", title: TRICK, why: TRICK },
    ]));
    await screen.getByText("<script>window.hacked=1</script>", { exact: false }).first().waitFor();
    expect(await screen.locator("img, main script").count()).toBe(0);
    for (const frame of page.frames()) expect(await frame.evaluate("window.hacked")).toBeUndefined();
    expect(errors).toEqual([]);
  });

  it("works with the keyboard alone, and the focus goes with the screen", async () => {
    const { page, screen, calls } = await show("show_dashboard", overview([PARTS[2]!, PARTS[4]!]), answer);
    await screen.getByRole("button", { name: /^Open/ }).waitFor();
    await press(page, "Tab");
    expect(await screen.locator(":focus").evaluate((el) => el.tagName)).toBe("SUMMARY");
    await press(page, "Tab");
    const outline = await screen.locator(":focus").evaluate((el: any) => { const s = (globalThis as any).getComputedStyle(el); return `${s.outlineStyle} ${s.outlineWidth}`; });
    expect(outline).toMatch(/^solid [23]px$/);
    await press(page, "Enter");
    await screen.getByText("What did q1 buy?").waitFor();
    await until(() => calls.length === 1);
    expect(await screen.locator(":focus").evaluate((el) => el.tagName)).toBe("MAIN");
    await press(page, "Tab");
    expect(await screen.locator(":focus").textContent()).toBe("Back to the overview");
  });

  it("every part and control has a name, no two controls the same, and it fits a phone", async () => {
    const { screen } = await show("show_dashboard", overview([...PARTS, { ...PARTS[1]!, rows: [{ name: "w".repeat(80), amount: "123456789.00", before: "123456789.00" }] }]), answer, { width: 320 });
    await screen.getByRole("heading", { level: 1, name: "Overview" }).waitFor();
    expect(await screen.getByRole("region").count()).toBe(PARTS.length + 1);
    const names = await screen.getByRole("button").evaluateAll((all) => all.map((el: any) => el.getAttribute("aria-label") ?? el.textContent));
    expect(new Set(names).size).toBe(names.length);
    expect(await screen.getByRole("img", { name: /numbers are in the table/ }).count()).toBe(1);
    expect(await screen.locator("html").evaluate((el: any) => el.scrollWidth <= el.clientWidth)).toBe(true);
  });
});
