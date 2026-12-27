// Step 47: the same SSO store in Neon.
// sso_providers and sso_provider_domains are forced-RLS tables keyed on
// company_id. Company access runs in the tenant transaction. The sign-in lookup
// runs before a company is known, so it opens a lookup transaction that may read
// only the exact issuer or domain presented (the policies in 0011), never a list.

import { ssoProviderSchema, type SsoProvider, type SsoStore } from "./types.js";

export interface SsoTx {
  query(text: string, params?: unknown[]): Promise<{ rows: Array<Record<string, unknown>> }>;
}

export interface SsoSqlClient {
  /** The tenant transaction: app.company_id is set from the caller's session. */
  transaction<T>(companyId: string, fn: (tx: SsoTx) => Promise<T>): Promise<T>;
  /**
   * The sign-in lookup: no company is known yet, so the caller sets only the
   * exact issuer and/or domain on the transaction (app.sso_issuer, app.sso_domain).
   */
  lookup<T>(match: { issuer?: string; domain?: string }, fn: (tx: SsoTx) => Promise<T>): Promise<T>;
}

const PROVIDER_COLUMNS = "id, company_id, kind, issuer, status";

function providerFrom(row: Record<string, unknown>, domains: string[]): SsoProvider {
  return ssoProviderSchema.parse({
    id: String(row.id),
    companyId: String(row.company_id),
    kind: String(row.kind),
    issuer: String(row.issuer),
    domains,
    status: String(row.status),
  });
}

async function domainsOf(tx: SsoTx, providerId: string): Promise<string[]> {
  const { rows } = await tx.query("select domain from sso_provider_domains where provider_id = $1 order by domain", [providerId]);
  return rows.map((row) => String(row.domain));
}

export function neonSsoStore(sql: SsoSqlClient): SsoStore {
  return {
    async save(provider) {
      const parsed = ssoProviderSchema.parse(provider);
      await sql.transaction(parsed.companyId, async (tx) => {
        await tx.query("insert into sso_providers (id, company_id, kind, issuer, status) values ($1, $2, $3, $4, $5)", [
          parsed.id,
          parsed.companyId,
          parsed.kind,
          parsed.issuer,
          parsed.status,
        ]);
        for (const domain of parsed.domains) {
          await tx.query("insert into sso_provider_domains (domain, company_id, provider_id) values ($1, $2, $3)", [domain, parsed.companyId, parsed.id]);
        }
      });
    },

    async forCompany(companyId) {
      return sql.transaction(companyId, async (tx) => {
        const { rows } = await tx.query(`select ${PROVIDER_COLUMNS} from sso_providers order by id`);
        const providers: SsoProvider[] = [];
        for (const row of rows) providers.push(providerFrom(row, await domainsOf(tx, String(row.id))));
        return providers;
      });
    },

    async byId(companyId, id) {
      return sql.transaction(companyId, async (tx) => {
        const { rows } = await tx.query(`select ${PROVIDER_COLUMNS} from sso_providers where id = $1`, [id]);
        const row = rows[0];
        return row ? providerFrom(row, await domainsOf(tx, String(row.id))) : null;
      });
    },

    async setStatus(companyId, id, status) {
      await sql.transaction(companyId, (tx) => tx.query("update sso_providers set status = $1 where id = $2", [status, id]));
    },

    async byIssuer(issuer) {
      return sql.lookup({ issuer }, async (tx) => {
        const { rows } = await tx.query(`select ${PROVIDER_COLUMNS} from sso_providers where issuer = $1`, [issuer]);
        const providers: SsoProvider[] = [];
        for (const row of rows) {
          // The issuer match opened the provider row; this opens its domains.
          await tx.query("select set_config('app.sso_provider_id', $1, true)", [String(row.id)]);
          providers.push(providerFrom(row, await domainsOf(tx, String(row.id))));
        }
        return providers;
      });
    },

    async byDomain(domain) {
      return sql.lookup({ domain }, async (tx) => {
        const { rows } = await tx.query("select provider_id from sso_provider_domains where domain = $1", [domain]);
        const providers: SsoProvider[] = [];
        const seen = new Set<string>();
        for (const row of rows) {
          const id = String(row.provider_id);
          if (seen.has(id)) continue;
          seen.add(id);
          await tx.query("select set_config('app.sso_provider_id', $1, true)", [id]);
          const provider = await tx.query(`select ${PROVIDER_COLUMNS} from sso_providers where id = $1`, [id]);
          const found = provider.rows[0];
          if (found) providers.push(providerFrom(found, await domainsOf(tx, id)));
        }
        return providers;
      });
    },
  };
}
