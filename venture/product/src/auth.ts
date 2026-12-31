// Why: sign-in, companies, roles and invitations, with Better Auth. Its tables are in their own schema,
// reached by their own database role, which can't read the books.
import { mcp, requireMcpAuth } from "@better-auth/mcp";
import { sso } from "@better-auth/sso";
import { type BetterAuthOptions, betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins/email-otp";
import { organization } from "better-auth/plugins/organization";
import { jwt } from "better-auth/plugins/jwt";
import { createAccessControl } from "better-auth/plugins/access";
import type { Pool } from "pg";
import { PatientPool } from "./db.ts";
import { mail } from "./email.ts";
import { withoutLinks } from "./no-links.ts";
import { mayOpenShops } from "./openers.ts";

const ac = createAccessControl({ organization: ["update"], member: ["create", "update", "delete"], invitation: ["create", "cancel"] } as const);
const roles = {
  owner: ac.newRole({ organization: ["update"], member: ["create", "update", "delete"], invitation: ["create", "cancel"] }),
  reviewer: ac.newRole({ organization: [] }),
  viewer: ac.newRole({ organization: [] }),
};
const HOUR = 3600;
/** Where an AI app connects, and the only place its tokens work. */
export const mcpUrl = (env: Env) => `${env.BASE_URL}/mcp`;
export const SCOPE = "closebook";
const COMPANY = "closebook/company"; // the claim that names the shop the person chose when they allowed the app

export function authOptions(env: Env, pool: Pool) {
  return {
    appName: "CloseBook",
    baseURL: env.BASE_URL,
    secret: env.AUTH_SECRET,
    database: pool,
    telemetry: { enabled: false },
    // Only its own sentence: what comes after it can hold an address or a token.
    logger: { level: "error", log: (_level, message) => console.error(JSON.stringify({ event: "failed", what: "sign-in", message: withoutLinks(message) })) },
    // No passwords: a code sent to the email address proves who it is.
    emailAndPassword: { enabled: false },
    session: { expiresIn: 7 * 24 * HOUR, updateAge: 24 * HOUR },
    // Counted in the database, because each request may reach another copy of the Worker.
    rateLimit: { enabled: true, storage: "database" },
    advanced: {
      database: { generateId: () => crypto.randomUUID() },
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] }, // set by Cloudflare, so a visitor can't choose it
    },
    databaseHooks: {
      session: {
        create: {
          // A new sign-in opens one of the person's companies, if they have any.
          before: async (session, ctx) => {
            const providerId = ctx?.path?.startsWith("/sso/") ? (ctx.params as { providerId?: string } | undefined)?.providerId : undefined;
            if (ctx?.path?.startsWith("/sso/")) {
              // Whoever a company's provider signs in is let into that company alone. A person who is also elsewhere uses a code,
              // or else one company's provider could open another company's books.
              const provider = providerId && (await ctx.context.adapter.findOne<{ organizationId: string }>({ model: "ssoProvider", where: [{ field: "providerId", value: providerId }] }));
              const theirs = await ctx.context.adapter.findMany<{ organizationId: string }>({ model: "member", where: [{ field: "userId", value: session.userId }] });
              if (!provider || theirs.some((m) => m.organizationId !== provider.organizationId)) return false;
              return { data: { ...session, activeOrganizationId: provider.organizationId } };
            }
            const [first] = (await ctx?.context.adapter.findMany<{ organizationId: string }>({ model: "member", where: [{ field: "userId", value: session.userId }], limit: 1 })) ?? [];
            return { data: { ...session, activeOrganizationId: first?.organizationId ?? null } };
          },
        },
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6, expiresIn: 300, allowedAttempts: 3, storeOTP: "hashed",
        sendVerificationOTP: ({ email, otp }) => mail.send(env, { to: email, subject: "Your CloseBook code", text: `Your code is ${otp}. It works for five minutes.\n\nWe never ask for it by phone or in a chat. If you didn't ask for it, ignore this email.` }),
      }),
      organization({
        ac, roles, creatorRole: "owner",
        allowUserToCreateOrganization: (user) => mayOpenShops(env, user), // here, so that no way in goes around it
        organizationLimit: 5, invitationLimit: 20,
        disableOrganizationDeletion: true, // step 30 builds deletion, across every store
        requireEmailVerificationOnInvitation: true,
        invitationExpiresIn: 7 * 24 * HOUR,
        cancelPendingInvitationsOnReInvite: true,
        schema: { organization: { additionalFields: { currency: { type: "string", required: true } } } },
        organizationHooks: {
          beforeUpdateOrganization: async ({ organization }) => { if ("currency" in organization) throw new Error("A shop's currency can't change"); },
        },
        sendInvitationEmail: ({ id, email, role, organization }) =>
          mail.send(env, { to: email, subject: "An invitation to CloseBook", text: `You are invited to join ${withoutLinks(organization.name.replace(/\s+/g, " "))} on CloseBook as ${role}.\n\nSign in with this email address to accept:\n${env.BASE_URL}/invitation/${id}\n\nIt works for seven days.` }),
      }),
      // A larger company's own identity provider: src/sso-page.ts, docs/sso.md
      sso({
        providersLimit: 5,
        domainVerification: { enabled: true, tokenPrefix: "closebook" },
        organizationProvisioning: { getRole: async () => "viewer" as never }, // the least. An owner gives more
        saml: { requireTimestamps: true, allowIdpInitiated: false, algorithms: { onDeprecated: "reject" } },
        // It speaks for its own proven domain only. The library lets it name any address.
        resolveUser: async ({ providerId, providerUser }, { database }) => {
          const p = await database.findOne<{ domain: string; domainVerified: boolean | null }>({ model: "ssoProvider", where: [{ field: "providerId", value: providerId }] });
          return p?.domainVerified && providerUser.email.toLowerCase().endsWith(`@${p.domain}`) ? { action: "continue" } : { action: "reject", code: "not_your_domain" };
        },
      }),
      // AI apps, such as Claude and ChatGPT, sign a person in here and get a token for one shop.
      jwt({ disableSettingJwtHeader: true }),
      mcp({
        resource: mcpUrl(env),
        resourceSeedScope: "process", // we build this for each request, and one Worker has one database
        loginPage: "/sign-in", consentPage: "/connect",
        scopes: [SCOPE, "offline_access"],
        grantTypes: ["authorization_code", "refresh_token"],
        accessTokenExpiresIn: HOUR / 4,
        // An app introduces itself. That gives it nothing: a person must still allow it, for one shop.
        allowDynamicClientRegistration: true, allowUnauthenticatedClientRegistration: true, clientRegistrationDefaultApplicationType: "infer",
        postLogin: {
          page: "/connect",
          shouldRedirect: ({ session }) => !session.activeOrganizationId,
          consentReferenceId: ({ session }) => session.activeOrganizationId as string | undefined,
        },
        customAccessTokenClaims: ({ referenceId }) => ({ [COMPANY]: referenceId }),
      }),
    ],
  } satisfies BetterAuthOptions;
}

type Auth = ReturnType<typeof open>;
const open = (env: Env, pool: Pool) => betterAuth(authOptions(env, pool));

/** A connection belongs to one request in a Worker, so it is opened and closed around the work. */
export async function withAuth<T>(env: Env, work: (auth: Auth) => Promise<T>): Promise<T> {
  const pool = new PatientPool({ connectionString: env.AUTH_DATABASE_URL, max: 3, connectionTimeoutMillis: 5_000 });
  pool.on("error", () => {}); // a dropped connection also fails its query
  try {
    return await work(open(env, pool));
  } finally {
    await pool.end();
  }
}

/** Calls one of the library's own routes, so that its rate limits count. They aren't open to the public. */
export function callAuth(env: Env, request: Request, path: string, body: object): Promise<Response> {
  const headers = new Headers({ "content-type": "application/json", origin: new URL(env.BASE_URL).origin });
  for (const name of ["cookie", "cf-connecting-ip", "user-agent"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  return withAuth(env, (auth) => auth.handler(new Request(`${env.BASE_URL}/api/auth${path}`, { method: "POST", headers, body: JSON.stringify(body) })));
}

// AI apps ----------------------------------------------------------------------

/** The library's routes that an AI app, an identity provider or its browser calls. The rest stay closed. */
const OPEN = /^\/(\.well-known\/(oauth-protected-resource(\/mcp)?|(oauth-authorization-server|openid-configuration)\/api\/auth)|api\/auth\/(jwks|oauth2\/(authorize|token|register|revoke)|sso\/callback\/[\w-]{36}|sso\/saml2\/sp\/acs\/[\w-]{36}))$/;
export const forAiApps = (pathname: string) => OPEN.test(pathname);
export const authorizeApp = (request: Request, env: Env) => withAuth(env, (auth) => auth.handler(request));

export type AppGrant = { userId: string; companyId: string; clientId: string };
const consentOf = (g: AppGrant) => [{ field: "userId", value: g.userId }, { field: "clientId", value: g.clientId }, { field: "referenceId", value: g.companyId }];

/** Checks the token's signature, issuer, address, time and scope, and that the person still allows this app. */
export async function grantOf(request: Request, env: Env): Promise<AppGrant | Response> {
  return withAuth(env, async (auth) => {
    let grant: AppGrant | null = null;
    const checked = await requireMcpAuth(auth, async (_, claims) => {
      const [userId, companyId, clientId] = [claims.sub, claims[COMPANY], claims.azp];
      if (typeof userId !== "string" || typeof companyId !== "string" || typeof clientId !== "string") return new Response("This token names no shop", { status: 403 });
      grant = { userId, companyId, clientId };
      return new Response();
    }, { resource: mcpUrl(env), requiredScopes: [SCOPE] })(request);
    if (!grant) return checked;
    const { adapter } = await auth.$context;
    if (await adapter.findOne({ model: "oauthConsent", where: consentOf(grant) })) return grant;
    // Without a token the library gives its usual "sign in" answer, which is what a disconnected app needs.
    return requireMcpAuth(auth, () => new Response(), { resource: mcpUrl(env), requiredScopes: [SCOPE] })(new Request(request.url, { method: "POST" }));
  });
}

/** What an app calls itself, or null if it isn't known here. */
const nameOf = async (adapter: { findOne<T>(o: { model: string; where: { field: string; value: string }[] }): Promise<T | null> }, clientId: string) => {
  const app = await adapter.findOne<{ name?: string }>({ model: "oauthClient", where: [{ field: "clientId", value: clientId }] });
  return app && (app.name || "An app without a name");
};
export const appName = (env: Env, clientId: string) => withAuth(env, async (auth) => nameOf((await auth.$context).adapter, clientId));

/** The apps this person allowed for this shop. */
export const connectedApps = (env: Env, userId: string, companyId: string) =>
  withAuth(env, async (auth) => {
    const { adapter } = await auth.$context;
    const consents = await adapter.findMany<{ clientId: string }>({ model: "oauthConsent", where: [{ field: "userId", value: userId }, { field: "referenceId", value: companyId }] });
    return Promise.all(consents.map(async ({ clientId }) => ({ clientId, name: (await nameOf(adapter, clientId)) ?? "An app that is gone" })));
  });

/** Takes effect on the app's next call. */
export const disconnectApp = (env: Env, grant: AppGrant) =>
  withAuth(env, async (auth) => {
    const { adapter } = await auth.$context;
    await adapter.deleteMany({ model: "oauthConsent", where: consentOf(grant) });
    await adapter.deleteMany({ model: "oauthRefreshToken", where: consentOf(grant) });
  });
