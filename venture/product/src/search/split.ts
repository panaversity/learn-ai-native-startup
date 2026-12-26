// Why: cuts a document into passages small enough to quote, and keeps where each stood, so that an answer can be checked.
export type Passage = { passage: number; lineFrom: number; lineTo: number; heading: string; body: string };
const MOST = 900; // letters: about a paragraph

/** A passage never crosses an empty line or a heading. A longer paragraph is cut between lines, and a longer line where words end. */
export function split(text: string): Passage[] {
  const out: Passage[] = [];
  let [heading, open, from]: [string, string[], number] = ["", [], 0];
  const close = (to: number) => {
    const body = open.join("\n").trim();
    if (body) out.push({ passage: out.length + 1, lineFrom: from, lineTo: to, heading, body });
    open = [];
  };
  for (const [i, line] of text.split(/\r\n|\r|\n/).entries()) {
    const n = i + 1;
    const title = /^#{1,6}\s+(.+)/.exec(line);
    if (title || !line.trim()) { close(n - 1); if (title) heading = title[1]!.trim().slice(0, 200); continue; }
    if (open.length && open.join("\n").length + line.length > MOST) close(n - 1);
    for (const part of line.length > MOST ? line.match(new RegExp(`.{1,${MOST}}(?=\\s|$)|.{1,${MOST}}`, "gsu"))! : [line]) {
      if (line.length > MOST && open.length) close(n);
      if (!open.length) from = n;
      open.push(part);
    }
  }
  close(text.split(/\r\n|\r|\n/).length);
  return out;
}
