// The lab's own settings. The product has none of these.
interface LabEnv {
  PI_MODEL: string;
  SDK_MODEL: string;
  OPENAI_API_KEY: string;
  PI_WORKER: DurableObjectNamespace<import("./pi-worker.ts").PiWorker>;
  SDK_WORKER: DurableObjectNamespace<import("./sdk-worker.ts").SdkWorker>;
}
