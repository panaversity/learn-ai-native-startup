// Why: signed-in people for the tests, and what they do in a browser.
import { env, exports } from "cloudflare:workers";
import { database } from "../src/db.ts";

const HOST = "https://closebook.test";

/** Signs a session the way the sign-in library does, for tests that aren't about signing in. */
export async function cookieFor(companyId: string | null, memberId: string): Promise<string> {
  const token = crypto.randomUUID();
  await database(env.OWNER_URL).tx("", async (q) => {
    await q(`INSERT INTO auth."user" (id, name, email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, $1, $1 || '@example.com', true, now(), now()) ON CONFLICT DO NOTHING`, [memberId]);
    await q(`INSERT INTO auth.session (id, token, "userId", "expiresAt", "createdAt", "updatedAt", "activeOrganizationId") VALUES ($1, $1, $2, now() + interval '1 hour', now(), now(), $3)`, [token, memberId, companyId]);
  });
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.AUTH_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = Buffer.from(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(token))).toString("base64");
  return `__Secure-better-auth.session_token=${encodeURIComponent(`${token}.${signature}`)}`;
}

/** One person's browser: it keeps its cookies. */
export function browser(cookie = "", ip = `10.${[1, 2, 3].map(() => Math.floor(Math.random() * 256)).join(".")}`) {
  const jar = new Map(cookie ? [[cookie.split("=")[0]!, cookie.slice(cookie.indexOf("=") + 1)]] : []);
  const send = async (method: string, path: string, body?: URLSearchParams | FormData | object, headers: Record<string, string> = {}) => {
    const form = body instanceof URLSearchParams || body instanceof FormData;
    const response = await exports.default.fetch(HOST + path, {
      method, redirect: "manual",
      headers: { "cf-connecting-ip": ip, origin: HOST, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), ...(body && !form && { "content-type": "application/json" }), ...headers },
      ...(body && { body: form ? (body as FormData) : JSON.stringify(body) }),
    });
    for (const line of response.headers.getSetCookie()) {
      const [pair] = line.split(";");
      const at = pair!.indexOf("=");
      if (/max-age=0/i.test(line)) jar.delete(pair!.slice(0, at));
      else jar.set(pair!.slice(0, at), pair!.slice(at + 1));
    }
    return response;
  };
  return {
    get: (path: string, headers?: Record<string, string>) => send("GET", path, undefined, headers),
    form: (path: string, fields: Record<string, string>, headers?: Record<string, string>) => send("POST", path, new URLSearchParams(fields), headers),
    post: (path: string, body: object, headers?: Record<string, string>) => send("POST", path, body, headers),
    upload: (path: string, body: FormData) => send("POST", path, body),
    put: (path: string, body: object) => send("PUT", path, body),
  };
}
export const as = async (companyId: string | null, memberId: string) => browser(await cookieFor(companyId, memberId));

export const eventually = async <T>(read: () => Promise<T> | T, ok: (value: T) => boolean, ms = 8_000): Promise<T> => {
  const end = Date.now() + ms;
  for (;;) {
    const value = await read();
    if (ok(value) || Date.now() > end) return value;
    await new Promise((r) => setTimeout(r, 40));
  }
};
