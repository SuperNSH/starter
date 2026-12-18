import { type App, open } from "nsh/test";
import { crashStub } from "./crashStub";

export function row(app: App, id: string): string {
  return app.accessibility(`id:t-${id}`)?.name ?? "";
}

export function waitRow(app: App, id: string, pattern: RegExp, timeout = 5000): Promise<void> {
  return app.waitUntil(() => pattern.test(row(app, id)), { timeout });
}

export async function openHarness(storage: Record<string, string>, options: { network?: Record<string, unknown>; platform?: string } = {}): Promise<App> {
  const app = await open("./harness.tsx", {
    clock: { time: 0 },
    storage,
    network: options.network as never,
    platform: options.platform as never,
    modules: { "starter-native": crashStub() } as never,
  });
  await app.waitUntil(() => row(app, "ready") === "ready" && row(app, "fake-api") !== "pending", { timeout: 5000 });
  return app;
}

export function stored(app: App, key: string): string {
  return app.storage()[key] ?? "";
}
