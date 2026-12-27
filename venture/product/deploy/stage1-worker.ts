// Stage 1: the Worker alone, with a health check. Nothing else:
// no Durable Object, Queue, Cron, R2, AI Gateway or secret yet.

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      const at = new Date().toISOString();
      console.log(`health check at ${at}`);
      return Response.json({ status: "ok", worker: "ledger-desk-staging", stage: 1, at });
    }
    return new Response("not found", { status: 404 });
  },
};
