// Why: signing a month locks it, and we can't see whether an AI app really asked the person. So an app may sign
// only for an accountant who said so when they connected it, and only where SIGN_IN_CHAT is on.
// The founder decided on 2026-12-31 that months are signed on our own page, so it is off.
import { database } from "./db.ts";

export const MAY_NOT_SIGN = ["APP_MAY_NOT_SIGN", "This app may not sign months"] as const;

export const signsInChat = (env: Env): boolean => (env.SIGN_IN_CHAT as string) === "on";

type Who = { companyId: string; memberId: string; clientId: string };

export const maySign = async (env: Env, { companyId, memberId, clientId }: Who): Promise<boolean> =>
  signsInChat(env) && (await database(env.DATABASE_URL).tx(companyId, (q) => q("SELECT 1 FROM app_rights WHERE member_id = $1 AND client_id = $2", [memberId, clientId]))).length > 0;

/** Set each time the person connects the app, so leaving the box empty takes the right away. */
export const letSign = (env: Env, { companyId, memberId, clientId }: Who, yes: boolean) =>
  database(env.DATABASE_URL).tx(companyId, async (q) => {
    await q("DELETE FROM app_rights WHERE member_id = $1 AND client_id = $2", [memberId, clientId]);
    if (yes) await q("INSERT INTO app_rights (company_id, member_id, client_id) VALUES ($1, $2, $3)", [companyId, memberId, clientId]);
  });
