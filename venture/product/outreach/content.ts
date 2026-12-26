// Why: what we publish. An AI drafts it, and a claim without proof stops it here. A person reads the exact text, approves
// it and puts it out. Nothing in here can publish.
import { SEGMENTS } from "./outreach.ts";

export type Piece = { id: string; segment: (typeof SEGMENTS)[number] | "everyone"; due: string; claims: { text: string; proof: string }[]; body: string };
const HEAD = /^---\nid: (C\d{2})\nsegment: (\w+)\ndue: (\d{4}-\d{2}-\d{2})\nclaims:\n((?:- .+\n)+)---\n([\s\S]+)$/;

export function readPiece(text: string): Piece {
  const m = HEAD.exec(text.replaceAll("\r\n", "\n"));
  if (!m) throw new Error("A piece begins with id, segment, due and claims, in this order: outreach/README.md");
  const claims = m[4]!.trim().split("\n").map((line) => {
    const at = line.lastIndexOf(" | ");
    if (at < 0) throw new Error("Each claim is written: - the words in the text | the file that proves them");
    return { text: line.slice(2, at).trim(), proof: line.slice(at + 3).trim() };
  });
  if (m[2] !== "everyone" && !(SEGMENTS as readonly string[]).includes(m[2]!)) throw new Error("We don't have this segment");
  return { id: m[1]!, segment: m[2] as Piece["segment"], due: m[3]!, claims, body: m[5]!.trim() };
}

/** Words that promise what nobody can show. The voice itself: venture/skills/brand-voice. */
const EMPTY = ["revolutionary", "guarantee", "seamless", "effortless", "game-chang", "world-class", "cutting-edge", "100%", "fully automated", "never makes mistakes", "trusted by", "our customers", "leading", "certified", "compliant"];

/** What stops a piece. `exists` says whether a path under venture/ is there. */
export function wrongWith(p: Piece, exists: (path: string) => boolean): string[] {
  const problems: string[] = [];
  let rest = p.body;
  for (const c of p.claims) {
    if (!p.body.includes(c.text)) problems.push(`This claim isn't in the text: ${c.text}`);
    if (c.proof.includes("..") || !exists(c.proof)) problems.push(`There is no such proof: ${c.proof}`);
    rest = rest.replaceAll(c.text, "");
  }
  const free = /\d[\d.,]*%?/.exec(rest);
  if (free) problems.push(`A number stands outside the claims: ${free[0]}`);
  for (const w of EMPTY) if (rest.toLowerCase().includes(w)) problems.push(`"${w}" needs a claim with a proof, or goes`);
  if (/[\w.+-]+@[\w-]+\.\w/.test(p.body)) problems.push("An address of a person or a company is in the text");
  return problems;
}

/** approved.log of the content: day, ID, the text's fingerprint. A changed text isn't approved. */
export const isApproved = (log: string, id: string, print: string) => log.split("\n").some((l) => { const [, i, p] = l.trim().split(","); return i === id && p === print; });
