// What cloudflare.config.ts can't say about Env: which class each object and workflow is, and the secrets the Worker can do without.
type Parts = typeof import("./index.ts");
declare namespace Cloudflare {
  interface Env {
    CLOSEBOOK_WORKER: DurableObjectNamespace<InstanceType<Parts["CloseBookWorker"]>>;
    COORDINATOR: DurableObjectNamespace<InstanceType<Parts["Coordinator"]>>;
    REVIEW_DRAFTS: DurableObjectNamespace<InstanceType<Parts["ReviewDrafts"]>>;
    MONTHLY_CLOSE: Workflow<Parameters<InstanceType<Parts["MonthlyClose"]>["run"]>[0]["payload"]>;
    READ_DOCUMENT: Workflow<Parameters<InstanceType<Parts["ReadDocument"]>["run"]>[0]["payload"]>;
    DREAM: Workflow<Parameters<InstanceType<Parts["Dream"]>["run"]>[0]["payload"]>;

    // Each is empty until its part is switched on.
    ANTHROPIC_API_KEY: string; // on our own computer only. A deployed Worker goes through AI Gateway
    SHOP_OPENERS: string;
    WHATSAPP_APP_SECRET: string;
    WHATSAPP_VERIFY_TOKEN: string;
    WHATSAPP_TOKEN: string;
    STRIPE_KEY: string;
    STRIPE_WEBHOOK_SECRET: string;
    QUICKBOOKS_CLIENT_ID: string;
    QUICKBOOKS_CLIENT_SECRET: string;
  }
}
