// Why: data we no longer need can't leak. The founder decides how long each kind is kept (docs/deletion.md); until
// then nothing goes. The Worker can only ask the database to delete what is too old, and can't say what that is.
import { database } from "./db.ts";

export async function expire(env: Env, companyId: string): Promise<void> {
  const gone = await database(env.DATABASE_URL).tx(companyId, (q) => q<{ data_class: string; n: string }>("SELECT * FROM expire_rows()"));
  for (const g of gone) if (Number(g.n)) console.log(JSON.stringify({ event: "expired", companyId, what: g.data_class, count: Number(g.n) }));
}

export async function expireSignIns(env: Env): Promise<void> {
  const [out] = await database(env.DATABASE_URL).tx("", (q) => q<{ n: string }>("SELECT expire_sign_ins() AS n"));
  if (Number(out!.n)) console.log(JSON.stringify({ event: "expired", what: "sign_ins", count: Number(out!.n) }));
}
