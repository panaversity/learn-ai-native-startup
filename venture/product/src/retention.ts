// Why: data we no longer need can't leak. The founder decided how long each kind is kept (docs/deletion.md). The Worker can only ask the database to delete what is too old, and can't say what that is.
import { noteAccess, US } from "./access-log.ts";
import { database } from "./db.ts";

export async function expire(env: Env, companyId: string): Promise<void> {
  const gone = await database(env.DATABASE_URL).tx(companyId, async (q) => {
    const rows = await q<{ data_class: string; n: string }>("SELECT * FROM expire_rows()");
    // The owners' proof. Not for the access log itself: each line about it would be one more to delete later.
    for (const r of rows) if (Number(r.n) && r.data_class !== "access_log") await noteAccess(q, companyId, US, "expired", r.data_class, `${r.n} deleted`);
    return rows;
  });
  for (const g of gone) if (Number(g.n)) console.log(JSON.stringify({ event: "expired", companyId, what: g.data_class, count: Number(g.n) }));
}

export async function expireSignIns(env: Env): Promise<void> {
  const [out] = await database(env.DATABASE_URL).tx("", (q) => q<{ n: string }>("SELECT expire_sign_ins() AS n"));
  if (Number(out!.n)) console.log(JSON.stringify({ event: "expired", what: "sign_ins", count: Number(out!.n) }));
}
