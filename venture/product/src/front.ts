// Why: what every request and every answer goes through, whichever door it is for.

/** Meta sends up to 3 MB. Only a receipt photo is larger. */
const MOST = 3_000_000;
const MOST_FOR_A_PHOTO = 10_010_000;

/** The same request with its body read, or null if there is too much of it. A length that is given can be a lie, so we count. */
export async function readWithin(request: Request): Promise<Request | null> {
  if (!request.body) return request;
  const most = new URL(request.url).pathname.startsWith("/receipt/") ? MOST_FOR_A_PHOTO : MOST;
  if (Number(request.headers.get("content-length") ?? 0) > most) return null;
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of request.body as unknown as AsyncIterable<Uint8Array>) {
    size += part.byteLength;
    if (size > most) return null;
    parts.push(part);
  }
  return new Request(request, { body: Buffer.concat(parts) });
}

const ALWAYS = { "strict-transport-security": "max-age=31536000", "x-content-type-options": "nosniff" };

/** The same answer, with what no answer may go without. */
export function guarded(response: Response): Response {
  const out = new Response(response.body, response);
  for (const [name, value] of Object.entries(ALWAYS)) out.headers.set(name, value);
  if (!out.headers.has("cache-control")) out.headers.set("cache-control", "no-store");
  return out;
}
