// Why: turns what the model says about each token into places in the text. Apart from the model, so that a test needs no weights.
export type Span = { label: string; start: number; end: number; score: number };
/** One token: its IDs' text comes from `decode`, and `chances` has one number for each of `names`. */
export type Token = { id: number; chances: ArrayLike<number> };

/** Where each token stands in the text. A letter can be more than one token: those share its place. */
export function where(text: string, ids: readonly number[], decode: (ids: number[]) => string): [start: number, end: number][] {
  const at: [number, number][] = [];
  let [from, open]: [number, number[]] = [0, []];
  for (const [i, id] of ids.entries()) {
    open.push(id);
    const said = decode(open);
    if (said.includes("\uFFFD") && !text.startsWith(said, from)) continue; // half a letter so far
    if (!text.startsWith(said, from)) throw new Error("The tokens don't spell the text");
    for (let j = i - open.length + 1; j <= i; j += 1) at[j] = [from, from + said.length];
    from += said.length;
    open = [];
  }
  if (from !== text.length) throw new Error("The tokens don't cover the text"); // cut short: the rest wasn't checked
  return at;
}

/** Tokens that are personal with at least this chance, whatever their kind, joined where they touch. The kind is the likeliest one. */
export function spansOf(text: string, tokens: readonly Token[], names: readonly string[], threshold: number, decode: (ids: number[]) => string): Span[] {
  const kinds = names.map((n) => n.replace(/^[BIES]-/, ""));
  const at = where(text, tokens.map((t) => t.id), decode);
  const spans: Span[] = [];
  let open = "";
  for (const [i, t] of tokens.entries()) {
    const by = new Map<string, number>();
    for (const [k, kind] of kinds.entries()) by.set(kind, (by.get(kind) ?? 0) + t.chances[k]!);
    const score = 1 - (by.get("O") ?? 0);
    by.delete("O");
    const [label] = [...by].reduce((a, b) => (b[1] > a[1] ? b : a));
    const [start, end] = at[i]!;
    if (score < threshold) { open = ""; continue; }
    const last = spans.at(-1);
    const begins = names[t.chances.length ? likeliest(t.chances) : 0]!.startsWith("B-");
    if (last && open === label && !begins) { last.end = Math.max(last.end, end); last.score = Math.min(last.score, score); }
    else spans.push({ label, start, end, score });
    open = label;
  }
  // A token often begins with the space before its word.
  return spans.map((s) => { const words = text.slice(s.start, s.end); return { ...s, start: s.start + words.length - words.trimStart().length, end: s.end - (words.length - words.trimEnd().length) }; }).filter((s) => s.end > s.start);
}
function likeliest(chances: ArrayLike<number>): number {
  let best = 0;
  for (let i = 1; i < chances.length; i += 1) if (chances[i]! > chances[best]!) best = i;
  return best;
}
