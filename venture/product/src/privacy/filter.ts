// Why: the one place that asks the filter, an open-weight model we run ourselves, where the personal data in a text is.
// It finds most, and never all. What it can't answer isn't sent on: the caller hears FilterDown.
import { z } from "zod";
import { onOurOwnComputer } from "../platform/models.ts";
import { byNames } from "./names.ts";
import { combine, type Span } from "./rules.ts";

const LABELS = ["private_person", "private_address", "private_email", "private_phone", "private_url", "private_date", "account_number", "secret"] as const;
const Found = z.object({ label: z.enum(LABELS), start: z.number().int().min(0), end: z.number().int(), score: z.number() });
const Answer = z.object({ spans: z.array(Found) });
export class FilterDown extends Error {}

const WAIT_MS = 10_000;
/** Longer texts are refused, not cut: a part that nobody checked must not pass. */
export const MOST = 40_000;

/** Tests put a made-up filter here. */
export const seam = { ask };

async function ask(env: Env, text: string, threshold: number): Promise<Span[]> {
  const request = { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, threshold }), signal: AbortSignal.timeout(WAIT_MS) };
  if (!env.PRIVACY_FILTER_URL) {
    // Without the filter a name goes through. That is only for made-up shops on our own computer.
    if (onOurOwnComputer(env)) return [];
    throw new FilterDown("There is no filter");
  }
  const response = await fetch(`${env.PRIVACY_FILTER_URL}/spans`, request);
  if (!response.ok) throw new FilterDown(`The filter answered ${response.status}`);
  return Answer.parse(await response.json()).spans;
}

/** Where the personal data is, from the rules, the shop's own list of names and the model together, without overlaps and in order. */
export async function detect(env: Env, text: string, labels: readonly Span["label"][], threshold: number, names: readonly string[] = []): Promise<Span[]> {
  if (!text.trim()) return [];
  if (text.length > MOST) throw new FilterDown("The text is too long to check");
  let found: Span[];
  try {
    found = await seam.ask(env, text, threshold);
  } catch (error) {
    throw error instanceof FilterDown ? error : new FilterDown("The filter can't be reached", { cause: error });
  }
  if (found.some((s) => s.end > text.length || s.end <= s.start)) throw new FilterDown("The filter's answer doesn't fit the text");
  return combine(text, [...byNames(text, names), ...found], labels);
}
