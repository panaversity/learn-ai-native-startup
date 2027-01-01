// Why: what a tool gets when it is called from outside a conversation: by a person's AI app, or by a shop's own software.
import { approvalUrl, wakeSender } from "../channels/send.ts";
import { answerQuestion, startClose } from "../closing/start.ts";
import { confirmOf, type FromApp } from "../confirm.ts";
import { hex } from "../crypto.ts";
import { database } from "../db.ts";
import { openDoor, WAITS } from "../doors.ts";
import { admittedRules } from "../rules/rules.ts";
import { draftsOf } from "../screens/drafts.ts";
import { search } from "../search/search.ts";
import { screenOf } from "../screens/ticket.ts";
import type { Tenant } from "../tenant.ts";
import { findUpload, uploadLink } from "../upload-page.ts";
import type { ToolContext } from "./tool.ts";

type Call = { tool: string; args: unknown; correlationId: string; conversationId: string; /** Only an AI app can ask its person or show our screen. */ app?: FromApp };

export function contextOutside(env: Env, tenant: Tenant, { tool, args, correlationId, conversationId, app }: Call): ToolContext {
  const { caller } = tenant;
  const { companyId, memberId } = caller;
  return {
    caller, conversationId, taskId: correlationId, correlationId, door: openDoor(env), db: database(env.DATABASE_URL), rules: admittedRules(),
    now: Date.now, reminderMs: WAITS.reminderMs, wakes: 0,
    startClose: (period) => startClose(env, caller, period, { correlationId }),
    answer: (questionId, text) => answerQuestion(env, caller, questionId, text),
    approvalUrl: (proposalId, expiresAt) => approvalUrl(env, companyId, memberId, proposalId, new Date(expiresAt)),
    uploads: { link: (questionId) => uploadLink(env, caller, conversationId, questionId), find: (id) => findUpload(env, caller, id) },
    search: (question) => search(env, companyId, question),
    drafts: draftsOf(env, caller), ...(app && { screen: screenOf(env, caller, app.maySign), confirm: confirmOf(env, tenant, app) }),
    wakeSender: () => wakeSender(env, companyId),
    // Nothing is kept between calls, so the key comes from the call itself: the same call sent twice is one.
    memo: async (name) => `app-${hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([companyId, memberId, tool, name, args]))))}`,
  };
}
