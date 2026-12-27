import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/** The bank signs the body; anyone else's signature is refused. */
export function verifyWebhookSignature(secret: string, body: string, signature: string): boolean {
  const expected = createHmac("sha256", secret).update(body).digest("hex");
  const given = Buffer.from(signature);
  const want = Buffer.from(expected);
  return given.length === want.length && timingSafeEqual(given, want);
}

// Even a signed body is validated: a signature proves who sent it, not that its
// fields are well formed. A strict schema refuses extra fields and hostile ids.
export const webEventSchema = z
  .object({
    id: z.string().min(1).max(200),
    companyId: z.string().regex(/^[a-z0-9-]{1,40}$/),
    period: z.string().regex(/^\d{4}-\d{2}$/),
    type: z.string().max(100).optional(),
  })
  .strict();

export type WebEvent = z.infer<typeof webEventSchema>;

/**
 * The signed web-event endpoint. Signature first, then accept once (by event id),
 * then start the company's own process. Never a company from anywhere but the event
 * it was signed for, and the process id carries that company.
 */
export async function handleWebEvent(
  request: { headers: Record<string, string>; body: string },
  deps: { secret: string; acceptOnce: (eventId: string) => Promise<boolean>; start: (companyId: string, period: string) => Promise<void> },
): Promise<{ status: number; body: unknown }> {
  const signature = request.headers["x-signature"] ?? "";
  if (!verifyWebhookSignature(deps.secret, request.body, signature)) {
    return { status: 401, body: { error: "bad-signature" } };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(request.body);
  } catch {
    return { status: 400, body: { error: "bad-body" } };
  }
  const parsed = webEventSchema.safeParse(raw);
  if (!parsed.success) return { status: 400, body: { error: "bad-event" } };
  const event = parsed.data;
  const first = await deps.acceptOnce(event.id);
  if (!first) return { status: 200, body: { accepted: false, duplicate: true } };
  await deps.start(event.companyId, event.period);
  return { status: 200, body: { accepted: true } };
}
