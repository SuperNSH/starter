import { platform } from "nsh";
import { checkForUpdate, downloadUpdate, installAndRestart } from "nsh/updater";
import { appError, asAppError, type AppError } from "./error";
import { info, updaterFeed } from "./manifest";
import { sleep } from "./time";

export interface Release {
  readonly version: string;
  readonly notes: string | null;
  readonly size: number | null;
}

export type Support =
  | { readonly kind: "configured" }
  | { readonly kind: "notConfigured" }
  | { readonly kind: "unsupported"; readonly why: string };

export type Progress = (received: number, total: number | null) => void;

export interface UpdateService {
  support(): Support;
  currentVersion(): string;
  check(): Promise<Release | null>;
  download(progress: Progress): Promise<void>;
  installAndRestart(): Promise<void>;
}

export const CONFIGURED: Support = { kind: "configured" };
export const NOT_CONFIGURED: Support = { kind: "notConfigured" };

export function unsupported(why: string): Support {
  return { kind: "unsupported", why };
}

export function failure(code: string, message: string, detail: unknown): AppError {
  return appError(code, message).withDetail(detail instanceof Error ? detail.message : String(detail));
}

export function refusal(error: unknown, code: string, message: string): AppError {
  const raw = error as { code?: unknown } | null;
  if (raw?.code === "ERR_FEATURE_UNAVAILABLE_ON_PLATFORM") return failure("unsupported", message, error);
  return failure(code, message, error);
}

export class NshUpdater implements UpdateService {
  support(): Support {
    switch (platform.os) {
      case "ios":
      case "android":
        return unsupported("iOS and Android apps update through their store, not by replacing themselves");
      case "web":
        return unsupported("A web app updates when the page reloads: the server holds the new version");
      default:
        return updaterFeed() ? CONFIGURED : NOT_CONFIGURED;
    }
  }

  currentVersion(): string {
    return info().version;
  }

  async check(): Promise<Release | null> {
    try {
      const update = await checkForUpdate();
      return update ? { version: update.version, notes: update.notes ?? null, size: null } : null;
    } catch (error) {
      throw refusal(error, "network", "The check failed");
    }
  }

  async download(progress: Progress): Promise<void> {
    try {
      await downloadUpdate((chunk) => progress(chunk.received, chunk.total ?? null));
    } catch (error) {
      throw refusal(error, "network", "The download failed");
    }
  }

  async installAndRestart(): Promise<void> {
    try {
      await installAndRestart();
    } catch (error) {
      throw refusal(asAppError(error), "install", "This run cannot replace itself");
    }
  }
}

export interface Script {
  support: Support;
  current: string;
  check: { ok: true; release: Release | null } | { ok: false; detail: string };
  chunks: readonly number[];
  stepMs: number;
  downloadError: string | null;
  checks: number;
  installs: number;
}

export function script(): Script {
  return {
    support: CONFIGURED,
    current: "1.0.0",
    check: { ok: true, release: null },
    chunks: [],
    stepMs: 100,
    downloadError: null,
    checks: 0,
    installs: 0,
  };
}

export class FakeUpdater implements UpdateService {
  private state: Script = script();

  edit(change: (next: Script) => void): void {
    this.state = { ...this.state };
    change(this.state);
  }

  now(): Script {
    return this.state;
  }

  support(): Support {
    return this.state.support;
  }

  currentVersion(): string {
    return this.state.current;
  }

  async check(): Promise<Release | null> {
    this.edit((next) => {
      next.checks += 1;
    });
    const answer = this.state.check;
    if (answer.ok) return answer.release;
    throw failure("network", "The check failed", answer.detail);
  }

  async download(progress: Progress): Promise<void> {
    const { chunks, stepMs, downloadError } = this.state;
    let received = 0;
    for (const chunk of chunks) {
      await sleep(stepMs);
      received += chunk;
      progress(received, chunks.reduce((sum, size) => sum + size, 0));
    }
    if (downloadError !== null) throw failure("network", "The download failed", downloadError);
  }

  async installAndRestart(): Promise<void> {
    this.edit((next) => {
      next.installs += 1;
    });
  }
}

let processService: UpdateService | null = null;
const shared: UpdateService = new NshUpdater();

export function useForProcess(service: UpdateService): void {
  processService = service;
}

export function service(): UpdateService {
  return processService ?? shared;
}
