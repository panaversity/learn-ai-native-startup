// Why: the Worker's front door. Each way in works out for itself who is calling: a session, a token, a signature or a linked number.
import { api } from "./api.ts";
import { approvalPage } from "./approval-page.ts";
import { authorizeApp, forAiApps } from "./auth.ts";
import { mcpDoor } from "./mcp.ts";
import { opsErase, opsSwitch } from "./ops.ts";
import { guarded, readWithin } from "./front.ts";
import { uploadPage } from "./upload-page.ts";
import { whatsappWebhook } from "./channels/whatsapp.ts";
import { pages } from "./pages.ts";
import { feedbackPage } from "./feedback.ts";
import { recordsPage } from "./records-page.ts";
import { documentsPage } from "./search/documents-page.ts";
import { keysPage } from "./platform/keys-page.ts";
import { publicApi } from "./platform/public-api.ts";
import { accessPage } from "./access.ts";
import { bankFeed, consume, onSchedule, type Work } from "./events.ts";

export { CloseBookWorker } from "./closebook-worker.ts";
export { MonthlyClose } from "./closing/monthly-close.ts";
export { ReadDocument } from "./search/read-document.ts";
export { Coordinator } from "./coordinator.ts";
export { ReviewDrafts } from "./screens/drafts.ts";

async function route(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname.startsWith("/api/v1/tools/") || pathname === "/api/v1/openapi.json") return publicApi(request, env);
  if (pathname === "/keys") return keysPage(request, env);
  if (pathname.startsWith("/api/v1/")) return api(request, env);
  if (pathname === "/channels/whatsapp") return whatsappWebhook(request, env);
  if (pathname === "/mcp") return mcpDoor(request, ctx);
  if (forAiApps(pathname)) return authorizeApp(request, env);
  if (pathname === "/ops/switch") return opsSwitch(request, env);
  if (pathname === "/ops/erase") return opsErase(request, env);
  if (pathname === "/records" || pathname === "/records/undo") return recordsPage(request, env);
  if (pathname === "/documents") return documentsPage(request, env);
  if (pathname === "/access") return accessPage(request, env);
  if (pathname === "/feedback") return feedbackPage(request, env);
  const shown = await pages(request, env);
  if (shown) return shown;

  const approval = /^\/approve\/([\w-]+\.[\w-]+)$/.exec(pathname);
  if (approval) return approvalPage(request, env, approval[1]!);

  const receipt = /^\/receipt\/([\w-]+\.[\w-]+)$/.exec(pathname);
  if (receipt) return uploadPage(request, env, receipt[1]!);

  const feed = /^\/events\/([a-z0-9-]{1,40})\/bank-feed$/.exec(pathname);
  if (feed) return bankFeed(request, env, feed[1]!);

  return new Response("Not found", { status: 404 });
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const whole = await readWithin(request);
    return guarded(whole ? await route(whole, env, ctx) : new Response("That is too large", { status: 413 }));
  },
  queue: (batch, env) => consume(batch, env),
  scheduled: (event, env) => onSchedule(env, event.cron, new Date(event.scheduledTime)),
} satisfies ExportedHandler<Env, Work>;
