// Better Auth 1.7.31 with the organization plugin: the shell that connects the
// sign-in library to our Neon dev branch and our three roles. The core stays
// framework-free (src/tenant/); this file is the deployment wiring, like stage4.
//
// Verified against the installed package (node_modules/better-auth), not from memory:
// - roles are declared with createAccessControl(defaultStatements) + newRole;
// - the database can be { dialect, type: "postgres" } (Kysely), column casing "camel";
// - the organization plugin adds activeOrganizationId to the session.

import { Pool } from "@neondatabase/serverless";
import { betterAuth } from "better-auth";
import { organization } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements, memberAc, ownerAc } from "better-auth/plugins/organization/access";
import { PostgresDialect } from "kysely";

export type AuthEnv = {
  APP_DATABASE_URL: string;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL?: string;
};

// Owner manages the company; reviewer and viewer may only read it. What each may do
// in the PRODUCT is decided by src/core/roles.ts, checked in code on every tool.
const ac = createAccessControl(defaultStatements);
export const organizationRoles = {
  owner: ownerAc,
  reviewer: ac.newRole({ ac: ["read"] }),
  viewer: ac.newRole({ ac: ["read"] }),
};

export function createAuth(env: AuthEnv) {
  const pool = new Pool({ connectionString: env.APP_DATABASE_URL });
  // Neon's Pool speaks pg's protocol at runtime (both expose query(text, params)),
  // but its class type is not assignable to the PostgresPool Kysely expects.
  // One named cast, here only; the runtime contract is exercised by the deploy's test.
  type PostgresDialectConfig = NonNullable<ConstructorParameters<typeof PostgresDialect>[0]>;
  const kyselyPool = pool as unknown as PostgresDialectConfig["pool"];
  const auth = betterAuth({
    database: { dialect: new PostgresDialect({ pool: kyselyPool }), type: "postgres" },
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL ?? "http://localhost:8787",
    emailAndPassword: { enabled: true },
    plugins: [
      organization({
        ac,
        roles: organizationRoles,
        creatorRole: "owner",
      }),
    ],
  });
  // Workers: a Pool's I/O belongs to the request that created it, so a Worker entry
  // that builds auth per request closes the pool when the request is done.
  return Object.assign(auth, { close: () => pool.end() });
}

export type Auth = ReturnType<typeof createAuth>;

// ---------------------------------------------------------------------------
// Enterprise single sign-on (step 47)
// ---------------------------------------------------------------------------
// Follows https://better-auth.com/docs/plugins/sso. The SSO plugin is linked to
// the organization plugin: a provider is registered under one company's
// organization id, so a sign-in through it joins that company only. The company
// and role are still resolved by src/tenant/, and src/sso/ decides admission
// (a disabled provider admits nobody, an ambiguous domain is refused).
//
// The better-auth installed here (1.7.31) does not ship the SSO plugin yet (no
// better-auth/plugins/sso export), so this wiring is kept commented instead of
// importing a missing module. It is verified only when deployed on the founder's
// account, once the plugin is installed.
//
// import { sso } from "better-auth/plugins";
//
// // In createAuth's plugins array, after organization({ ac, roles, creatorRole: "owner" }):
// //
// //   sso({
// //     // The provider is the company's: sign-in provisions the user into that
// //     // organization, and the organization plugin supplies the role.
// //     organizationProvisioning: { disabled: false, defaultRole: "viewer" },
// //   }),
// //
// // Registering a provider (owner only), through the plugin's API:
// //
// //   await auth.api.registerSSOProvider({
// //     body: {
// //       providerId: "acme-oidc",
// //       issuer: "https://idp.example.com",
// //       domain: "example.com",
// //       organizationId: session.session.activeOrganizationId,
// //       oidcConfig: { clientId, clientSecret, discoveryEndpoint },
// //     },
// //     headers,
// //   });
// ---------------------------------------------------------------------------
