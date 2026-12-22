// Why: sign-in, companies, roles and invitations, with Better Auth. Its tables are in their own schema,
// reached by their own database role, which can't read the books.
import { type BetterAuthOptions, betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins/email-otp";
import { organization } from "better-auth/plugins/organization";
import { createAccessControl } from "better-auth/plugins/access";
import { Pool } from "pg";
import { mail } from "./email.ts";

const ac = createAccessControl({ organization: ["update"], member: ["create", "update", "delete"], invitation: ["create", "cancel"] } as const);
const roles = {
  owner: ac.newRole({ organization: ["update"], member: ["create", "update", "delete"], invitation: ["create", "cancel"] }),
  reviewer: ac.newRole({ organization: [] }),
  viewer: ac.newRole({ organization: [] }),
};
const HOUR = 3600;

export function authOptions(env: Env, pool: Pool) {
  return {
    appName: "CloseBook",
    baseURL: env.BASE_URL,
    secret: env.AUTH_SECRET,
    database: pool,
    telemetry: { enabled: false },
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
        organizationLimit: 5,
        disableOrganizationDeletion: true, // step 30 builds deletion, across every store
        requireEmailVerificationOnInvitation: true,
        invitationExpiresIn: 7 * 24 * HOUR,
        cancelPendingInvitationsOnReInvite: true,
        schema: { organization: { additionalFields: { currency: { type: "string", required: true } } } },
        organizationHooks: {
          beforeUpdateOrganization: async ({ organization }) => { if ("currency" in organization) throw new Error("A shop's currency can't change"); },
        },
        sendInvitationEmail: ({ id, email, role, organization }) =>
          mail.send(env, { to: email, subject: "An invitation to CloseBook", text: `You are invited to join ${organization.name} on CloseBook as ${role}.\n\nSign in with this email address to accept:\n${env.BASE_URL}/invitation/${id}\n\nIt works for seven days.` }),
      }),
    ],
  } satisfies BetterAuthOptions;
}

type Auth = ReturnType<typeof open>;
const open = (env: Env, pool: Pool) => betterAuth(authOptions(env, pool));

/** A connection belongs to one request in a Worker, so it is opened and closed around the work. */
export async function withAuth<T>(env: Env, work: (auth: Auth) => Promise<T>): Promise<T> {
  const pool = new Pool({ connectionString: env.AUTH_DATABASE_URL, max: 3, connectionTimeoutMillis: 5_000 });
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
