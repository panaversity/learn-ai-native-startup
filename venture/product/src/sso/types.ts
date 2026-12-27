// Step 47: single sign-on per company.
// A sign-in provider belongs to exactly one company (the customer's Better Auth
// organization: companyId is its organization id). Registration takes the company
// from the signed-in caller, never from input; a sign-in is resolved by its issuer
// or email domain and may only ever admit into that provider's own company. A
// domain is a company's claim, so one domain can belong to one company only.

import { z } from "zod";

export const ssoProviderKindSchema = z.enum(["oidc", "saml"]);
export type SsoProviderKind = z.infer<typeof ssoProviderKindSchema>;

export const ssoProviderStatusSchema = z.enum(["active", "disabled"]);
export type SsoProviderStatus = z.infer<typeof ssoProviderStatusSchema>;

/** A domain is a lowercase DNS name: no scheme, no path, no person. */
export const ssoDomainSchema = z
  .string()
  .min(3)
  .max(253)
  .regex(/^(?=.{3,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/, "a lowercase domain such as shop.example");

/** An OIDC issuer URL or a SAML entity id: one token, compared exactly. */
export const ssoIssuerSchema = z.string().min(1).max(2048).regex(/^\S+$/, "no spaces");

/** One company's sign-in provider, with its company always attached. */
export const ssoProviderSchema = z
  .object({
    id: z.string().min(1).max(200),
    companyId: z.string().min(1).max(200),
    kind: ssoProviderKindSchema,
    issuer: ssoIssuerSchema,
    domains: z.array(ssoDomainSchema).min(1).max(20),
    status: ssoProviderStatusSchema,
  })
  .strict();
export type SsoProvider = z.infer<typeof ssoProviderSchema>;

/** What a company's owner may set. There is no company id: it is the caller's. */
export const ssoRegistrationSchema = z
  .object({
    kind: ssoProviderKindSchema,
    issuer: ssoIssuerSchema,
    domains: z.array(z.string().min(1).max(253)).min(1).max(20),
  })
  .strict();
export type SsoRegistration = z.infer<typeof ssoRegistrationSchema>;

/** A sign-in attempt: the issuer an SSO flow reports, or the email being signed in. */
export const ssoSignInSchema = z
  .object({
    issuer: z.string().min(1).max(2048).optional(),
    email: z.string().min(3).max(320).optional(),
  })
  .strict()
  .refine((value) => Boolean(value.issuer ?? value.email), { message: "an issuer or an email is needed" });
export type SsoSignIn = z.infer<typeof ssoSignInSchema>;

/**
 * The audit-friendly answer to one admission attempt. It names a reason code,
 * never an email, a domain or a person, so it can be logged as it is.
 */
export const ssoAdmissionSchema = z.discriminatedUnion("admitted", [
  z
    .object({
      admitted: z.literal(true),
      companyId: z.string(),
      providerId: z.string(),
      reason: z.enum(["issuer-match", "domain-match"]),
    })
    .strict(),
  z
    .object({
      admitted: z.literal(false),
      reason: z.enum(["no-provider", "provider-disabled", "ambiguous", "invalid-input"]),
    })
    .strict(),
]);
export type SsoAdmission = z.infer<typeof ssoAdmissionSchema>;

/**
 * Where providers live. The company-scoped methods always take the company that
 * the caller's session resolved; the sign-in lookups run before a company is
 * known, so they may only read exact matches (issuer or domain), never a list.
 */
export interface SsoStore {
  save(provider: SsoProvider): Promise<void>;
  forCompany(companyId: string): Promise<SsoProvider[]>;
  byId(companyId: string, id: string): Promise<SsoProvider | null>;
  setStatus(companyId: string, id: string, status: SsoProviderStatus): Promise<void>;
  /** Sign-in lookup, no company known: exact issuer only. */
  byIssuer(issuer: string): Promise<SsoProvider[]>;
  /** Sign-in lookup, no company known: exact email domain only. */
  byDomain(domain: string): Promise<SsoProvider[]>;
}

/** The issuer is compared exactly; only surrounding whitespace is dropped. */
export function normalizeIssuer(issuer: string): string {
  return issuer.trim();
}

/** DNS names are case-insensitive: store and compare the lowercase form. */
export function normalizeDomain(domain: string): string {
  return domain.trim().toLowerCase();
}

/** The domain of an email, or null when it is not a usable domain. Never keeps the email. */
export function emailDomain(email: string): string | null {
  const at = email.lastIndexOf("@");
  if (at <= 0 || at === email.length - 1) return null;
  const domain = normalizeDomain(email.slice(at + 1));
  return ssoDomainSchema.safeParse(domain).success ? domain : null;
}
