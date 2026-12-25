// Why: the few pages people see. Plain HTML, no scripts, and every value escaped.
const HEADERS = {
  "content-type": "text/html; charset=utf-8",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  // Some addresses hold a signed link, which mustn't travel to other sites. "no-referrer" would also hide from
  // ourselves where our own forms come from, and then every one of them is refused.
  "referrer-policy": "same-origin",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};
export const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const page = (status: number, title: string, body: string) =>
  new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(title)}</title>
<style>body{font:16px/1.5 system-ui;max-width:44rem;margin:2rem auto;padding:0 1rem}td,th{text-align:left;padding:.4rem .6rem .4rem 0;border-bottom:1px solid #ccc}input,select,textarea{font:inherit;padding:.4rem;max-width:100%}textarea{width:100%}label{display:block;margin:.6rem 0}button{font:inherit;padding:.6rem 1.2rem;margin:.5rem .5rem 0 0}</style>
<h1>${escape(title)}</h1>${body}</html>`, { status, headers: HEADERS });

export const goTo = (path: string, cookies: string[] = []) => {
  const headers = new Headers({ location: path, "cache-control": "no-store", "referrer-policy": "same-origin" });
  for (const cookie of cookies) headers.append("set-cookie", cookie);
  return new Response(null, { status: 303, headers });
};
export const signInFirst = (path: string) => goTo(`/sign-in?next=${encodeURIComponent(path)}`);

/** A browser names the page a form came from. Another site's form is refused, whatever cookies come with it. */
export const fromElsewhere = (request: Request, env: Env) => {
  const origin = request.headers.get("origin");
  return origin !== null && origin !== new URL(env.BASE_URL).origin;
};
