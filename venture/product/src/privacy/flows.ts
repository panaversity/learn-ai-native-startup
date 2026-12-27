// Step 31: one flow, one decision.
// The module applies the action the founder chose for a flow and never sends
// text to a destination it is not allowed to reach. When the filter cannot
// answer, the safe outcome depends on the action:
//   pass            -> the destination is allowed and needs the text: send it
//   route           -> send it to the allowed destination: routed
//   mask / mask-and-restore / refuse -> hold or refuse, NEVER send unfiltered
// A filter failure is never treated as "nothing personal found".

import { mask, maskAndRestore } from "./mask.js";
import { ruleSpans } from "./rules.js";
import { mergeSpans, onlyLabels } from "./spans.js";
import type { PlaceholderStore } from "./store.js";
import type { FlowPolicy, PrivacyFilter, PrivacyLabel, PrivacySpan } from "./types.js";

export type FlowOutcome =
  | { kind: "passed"; text: string }
  | { kind: "masked"; text: string; spans: number }
  | { kind: "masked-and-restored"; text: string; mappingId: string; spans: number }
  | { kind: "routed"; text: string; dataClass: string; labels: PrivacyLabel[] }
  | { kind: "refused"; code: string; reason: string };

export type FlowDeps = {
  filter: PrivacyFilter;
  store?: PlaceholderStore;
  companyId?: string;
  mappingId?: string;
  now?: Date;
};

/** Both detectors, merged. A filter error propagates: the caller decides what is safe. */
async function detectAll(filter: PrivacyFilter, text: string, operatingPoint?: string): Promise<PrivacySpan[]> {
  const model = await filter.detect(text, operatingPoint ? { operatingPoint } : undefined);
  return mergeSpans([...model, ...ruleSpans(text)]);
}

export async function applyFlow(policy: FlowPolicy, deps: FlowDeps, text: string): Promise<FlowOutcome> {
  if (policy.action === "pass") return { kind: "passed", text };
  const spans = onlyLabels(await detectAll(deps.filter, text, policy.operatingPoint), policy.labels);
  if (policy.action === "route") {
    if (!policy.routeTo) throw new Error(`Flow ${policy.flow} routes but names no data class.`);
    return { kind: "routed", text, dataClass: policy.routeTo, labels: [...new Set(spans.map((span) => span.label))] };
  }
  if (policy.action === "refuse") {
    return spans.length > 0
      ? { kind: "refused", code: "personal-data", reason: "The text carries personal data this flow may not send." }
      : { kind: "passed", text };
  }
  if (policy.action === "mask") return { kind: "masked", text: mask(text, spans), spans: spans.length };
  // mask-and-restore
  if (!deps.store || !deps.companyId || !deps.mappingId) throw new Error("mask-and-restore needs a store, a company and a mapping id.");
  const masked = await maskAndRestore({
    text,
    spans,
    store: deps.store,
    companyId: deps.companyId,
    mappingId: deps.mappingId,
    now: deps.now ?? new Date(),
  });
  return { kind: "masked-and-restored", text: masked.text, mappingId: masked.mappingId, spans: masked.placeholders };
}

/**
 * The same, but a filter failure is turned into a refusal for every action that
 * cannot send the text unfiltered. This is the function callers use.
 */
export async function applyFlowOrFailClosed(policy: FlowPolicy, deps: FlowDeps, text: string): Promise<FlowOutcome> {
  try {
    return await applyFlow(policy, deps, text);
  } catch (error) {
    if (policy.action === "route" && policy.routeTo) {
      return { kind: "routed", text, dataClass: policy.routeTo, labels: [] };
    }
    if (policy.action === "pass") return { kind: "passed", text };
    return {
      kind: "refused",
      code: "filter-unavailable",
      reason: `The privacy filter could not answer, so flow ${policy.flow} holds the text (${(error as Error).message}).`,
    };
  }
}
