// Step 47: the SSO service.
// The company always comes from the caller (the signed-in owner), never from
// input. Admission is the sign-in side: it runs before a company is known, so it
// resolves one from the issuer or the email domain, refuses an ambiguous claim,
// a disabled provider and an unknown one, and otherwise admits into the matched
// provider's company - the only company a provider can ever admit into.

import type { Caller } from "../core/context.js";
import { Refused } from "../core/errors.js";
import type { SsoStore } from "./types.js";
import {
  emailDomain,
  normalizeDomain,
  normalizeIssuer,
  ssoAdmissionSchema,
  ssoDomainSchema,
  ssoProviderSchema,
  ssoProviderStatusSchema,
  ssoRegistrationSchema,
  ssoSignInSchema,
  type SsoAdmission,
  type SsoProvider,
  type SsoProviderStatus,
  type SsoRegistration,
  type SsoSignIn,
} from "./types.js";

export type SsoDeps = {
  store: SsoStore;
  /** Injectable so tests have stable ids; production uses a random UUID. */
  newId?: () => string;
};

export class SsoService {
  constructor(private readonly deps: SsoDeps) {}

  /**
   * The company's owner registers a provider for their OWN company. The input
   * has no company id (a strict schema refuses one): it is the caller's.
   */
  async register(caller: Caller, input: SsoRegistration): Promise<SsoProvider> {
    if (caller.role !== "owner") throw new Refused("not-allowed", "Only the company's owner registers a sign-in provider.");
    const parsed = ssoRegistrationSchema.safeParse(input);
    if (!parsed.success) throw new Refused("invalid-input", "A provider is registered with its kind, issuer and domains; the company comes from your sign-in.");

    const issuer = normalizeIssuer(parsed.data.issuer);
    const domains = [...new Set(parsed.data.domains.map(normalizeDomain))];
    for (const domain of domains) {
      if (!ssoDomainSchema.safeParse(domain).success) throw new Refused("invalid-input", "One of the domains is not a lowercase email domain.");
    }
    const provider = ssoProviderSchema.parse({
      id: `sso-${this.deps.newId?.() ?? crypto.randomUUID()}`,
      companyId: caller.companyId,
      kind: parsed.data.kind,
      issuer,
      domains,
      status: "active",
    });

    // One issuer, one owner per domain, across every company.
    if ((await this.deps.store.byIssuer(issuer)).length > 0) throw new Refused("already-claimed", "That issuer is already claimed.");
    for (const domain of domains) {
      if ((await this.deps.store.byDomain(domain)).length > 0) throw new Refused("already-claimed", "That domain is already claimed.");
    }
    await this.deps.store.save(provider);
    return provider;
  }

  /** The company's own providers, for its owner only. */
  async list(caller: Caller): Promise<{ providers: SsoProvider[] }> {
    if (caller.role !== "owner") throw new Refused("not-allowed", "Only the company's owner sees its sign-in providers.");
    return { providers: await this.deps.store.forCompany(caller.companyId) };
  }

  /** Enable or disable one of the company's own providers. */
  async setStatus(caller: Caller, providerId: string, status: SsoProviderStatus): Promise<SsoProvider> {
    if (caller.role !== "owner") throw new Refused("not-allowed", "Only the company's owner changes a sign-in provider.");
    const parsed = ssoProviderStatusSchema.parse(status);
    const existing = await this.deps.store.byId(caller.companyId, providerId);
    if (!existing) throw new Refused("not-found", "No such sign-in provider for your company.");
    if (existing.status !== parsed) await this.deps.store.setStatus(caller.companyId, providerId, parsed);
    return { ...existing, status: parsed };
  }

  /**
   * One admission attempt. The answer is a reason code, never an email or a
   * domain, so it is safe to audit. A provider can only admit into its own
   * company: no input names a company, and a match spread over two companies is
   * refused rather than picked.
   */
  async admit(input: SsoSignIn): Promise<SsoAdmission> {
    const parsed = ssoSignInSchema.safeParse(input);
    if (!parsed.success) return ssoAdmissionSchema.parse({ admitted: false, reason: "invalid-input" });

    const issuer = parsed.data.issuer ? normalizeIssuer(parsed.data.issuer) : undefined;
    const domain = parsed.data.email ? emailDomain(parsed.data.email) : null;
    if (parsed.data.email && !domain) return ssoAdmissionSchema.parse({ admitted: false, reason: "invalid-input" });
    if (!issuer && !domain) return ssoAdmissionSchema.parse({ admitted: false, reason: "invalid-input" });

    const issuerMatches = issuer ? await this.deps.store.byIssuer(issuer) : [];
    const domainMatches = domain ? await this.deps.store.byDomain(domain) : [];
    const matches = new Map<string, SsoProvider>();
    for (const row of [...issuerMatches, ...domainMatches]) matches.set(row.id, row);
    if (matches.size === 0) return ssoAdmissionSchema.parse({ admitted: false, reason: "no-provider" });

    const companies = new Set([...matches.values()].map((row) => row.companyId));
    if (companies.size > 1) return ssoAdmissionSchema.parse({ admitted: false, reason: "ambiguous" });

    const active = [...matches.values()].find((row) => row.status === "active");
    if (!active) return ssoAdmissionSchema.parse({ admitted: false, reason: "provider-disabled" });

    return ssoAdmissionSchema.parse({
      admitted: true,
      companyId: active.companyId,
      providerId: active.id,
      reason: issuerMatches.some((row) => row.id === active.id) ? "issuer-match" : "domain-match",
    });
  }
}
