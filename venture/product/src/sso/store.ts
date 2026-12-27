// Step 47: the in-memory SSO store, shaped like the Neon tables.
// sso_providers holds one row per provider; sso_provider_domains one row per
// claimed domain, so a domain can belong to one company only (the same unique
// rule the migration's index enforces). The optional seed stands for rows that
// already exist in the database (a restored backup, a manual insert): saves
// check the claims, the seed does not, so a test can show the service refusing
// an ambiguous domain instead of silently picking a company.

import { ssoProviderSchema, ssoProviderStatusSchema, type SsoProvider, type SsoProviderStatus, type SsoStore } from "./types.js";

function copy(provider: SsoProvider): SsoProvider {
  return { ...provider, domains: [...provider.domains] };
}

export function memorySsoStore(seed: SsoProvider[] = []): SsoStore {
  const providers = new Map<string, SsoProvider>();
  for (const row of seed) {
    const parsed = ssoProviderSchema.parse(row);
    providers.set(parsed.id, parsed);
  }
  const all = () => [...providers.values()];

  // The table's unique claims: one issuer, one owner per domain.
  function checkClaims(candidate: SsoProvider): void {
    for (const row of all()) {
      if (row.id === candidate.id) continue;
      if (row.issuer === candidate.issuer) throw new Error("issuer already claimed");
      if (row.domains.some((domain) => candidate.domains.includes(domain))) throw new Error("domain already claimed");
    }
  }

  return {
    async save(provider) {
      const parsed = ssoProviderSchema.parse(provider);
      if (providers.has(parsed.id)) throw new Error("that provider exists");
      checkClaims(parsed);
      providers.set(parsed.id, copy(parsed));
    },

    async forCompany(companyId) {
      return all()
        .filter((row) => row.companyId === companyId)
        .map(copy)
        .sort((a, b) => a.id.localeCompare(b.id));
    },

    async byId(companyId, id) {
      const row = providers.get(id);
      return row && row.companyId === companyId ? copy(row) : null;
    },

    async setStatus(companyId, id, status) {
      const parsed = ssoProviderStatusSchema.parse(status) as SsoProviderStatus;
      const row = providers.get(id);
      if (!row || row.companyId !== companyId) throw new Error("no such provider for this company");
      providers.set(id, { ...row, status: parsed });
    },

    async byIssuer(issuer) {
      return all().filter((row) => row.issuer === issuer).map(copy);
    },

    async byDomain(domain) {
      return all().filter((row) => row.domains.includes(domain)).map(copy);
    },
  };
}
