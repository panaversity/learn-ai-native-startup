// Why: our log lines as an OpenTelemetry trace. A job's correlation ID is its trace ID, so a close that waits a week in a
// Workflow, a queue and a conversation is still one trace. Cloudflare's own tracing would keep addresses, and some hold a signed link.
export type Line = { event: string; at: number; ms?: number; ok?: boolean; correlationId: string } & Record<string, string | number | boolean | null | undefined>;

/** Cloudflare's live log puts our lines inside its own, as an object or as text. So look at every level. */
function within(json: unknown): Record<string, unknown>[] {
  if (typeof json === "string") {
    if (!json.startsWith("{")) return [];
    try { return within(JSON.parse(json)); } catch { return []; }
  }
  if (!json || typeof json !== "object") return [];
  if ("correlationId" in json && "at" in json) return [json as Record<string, unknown>];
  return Object.values(json).flatMap(within);
}

/** Our own lines about one job, in the order things began. Other text, and other programs' lines, are passed over. */
export function linesOf(log: string, correlationId: string): Line[] {
  const found: Line[] = [];
  for (const raw of log.split("\n")) {
    if (!raw.includes(correlationId)) continue;
    const at = raw.indexOf('{"');
    let json: unknown;
    try { json = JSON.parse(raw.slice(at).replace(/\u001b\[[0-9;]*m/g, "")); } catch { continue; }
    for (const l of within(json)) if (l.correlationId === correlationId && typeof l.at === "number" && typeof l.event === "string") found.push(l as Line);
  }
  return found.sort((a, b) => a.at - (a.ms ?? 0) - (b.at - (b.ms ?? 0)));
}

const nano = (ms: number) => `${ms}000000`;
const value = (v: string | number | boolean) => (typeof v === "string" ? { stringValue: v } : typeof v === "boolean" ? { boolValue: v } : { doubleValue: v });

/** OTLP as JSON: https://opentelemetry.io/docs/specs/otlp/ */
export function toOtlp(lines: Line[], correlationId: string) {
  const traceId = correlationId.replaceAll("-", "").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(traceId)) throw new Error("This ID can't be a trace ID");
  const root = traceId.slice(0, 16);
  const begin = Math.min(...lines.map((l) => l.at - (l.ms ?? 0)));
  const end = Math.max(...lines.map((l) => l.at));
  const spans = lines.map(({ event, at, ms = 0, ok, correlationId: _, ...rest }, i) => ({
    traceId, spanId: (i + 1).toString(16).padStart(16, "0"), parentSpanId: root, name: rest.name ? `${event}: ${rest.name}` : event, kind: 1,
    startTimeUnixNano: nano(at - ms), endTimeUnixNano: nano(at),
    attributes: Object.entries(rest).flatMap(([key, v]) => (["string", "number", "boolean"].includes(typeof v) ? [{ key: `closebook.${key}`, value: value(v as string) }] : [])),
    status: { code: ok === false || event === "failed" ? 2 : 0 },
  }));
  return { resourceSpans: [{ resource: { attributes: [{ key: "service.name", value: { stringValue: "closebook" } }] }, scopeSpans: [{ scope: { name: "closebook" }, spans: [{ traceId, spanId: root, name: "job", kind: 1, startTimeUnixNano: nano(begin), endTimeUnixNano: nano(end), attributes: [], status: { code: 0 } }, ...spans] }] }] };
}
