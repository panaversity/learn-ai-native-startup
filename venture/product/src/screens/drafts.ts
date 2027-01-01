// Why: a review begun in one AI app goes on in another. One object per person per shop, named from the
// sign-in. A draft is never an answer: only answer_question sends one.
import { DurableObject } from "cloudflare:workers";
import type { Caller } from "../dsor/port.ts";
import type { Draft } from "./view.ts";

const KEEP_MS = 30 * 86_400_000;
const MOST = 500;

export class ReviewDrafts extends DurableObject<Env> {
  private get kv() { return this.ctx.storage.kv; }

  async load(): Promise<Record<string, Draft>> {
    return Object.fromEntries(this.kv.list<Draft>());
  }
  /** Keeps one choice, or forgets it. Everything goes 30 days after the last change. */
  async save(questionId: string, draft: Draft | null): Promise<boolean> {
    if (!draft) return this.kv.delete(questionId), true;
    if (this.kv.get(questionId) === undefined && [...this.kv.list()].length >= MOST) return false;
    this.kv.put(questionId, draft);
    await this.ctx.storage.setAlarm(Date.now() + KEEP_MS);
    return true;
  }
  override async alarm(): Promise<void> { await this.erase(); }
  async erase(): Promise<void> { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
  async holdsAnything(): Promise<boolean> { return [...this.kv.list()].length > 0; }
}

export type Drafts = { load(): Promise<Record<string, Draft>>; save(questionId: string, draft: Draft | null): Promise<boolean> };
export const draftsObject = (env: Env, companyId: string, memberId: string) => env.REVIEW_DRAFTS.getByName(`org:${companyId}:user:${memberId}`);
export function draftsOf(env: Env, { companyId, memberId }: Caller): Drafts {
  const mine = draftsObject(env, companyId, memberId);
  return { load: () => mine.load(), save: (questionId, draft) => mine.save(questionId, draft) };
}
