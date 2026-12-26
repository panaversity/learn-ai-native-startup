// Why: the lines of the access log that the database can't write by itself. Apart from the page, so scripts can use it.
import type { Query } from "./db.ts";

export const US = "us";
export const EVERYONE = "all";

/** For what no table shows, such as an export. `about` is an ID, and never an email or a name. */
export const noteAccess = (q: Query, companyId: string, actor: string, action: string, about = "", detail = "") =>
  q("INSERT INTO access_log (company_id, actor, action, about, detail) VALUES ($1, $2, $3, $4, $5)", [companyId, actor, action, about, detail.slice(0, 200)]);
