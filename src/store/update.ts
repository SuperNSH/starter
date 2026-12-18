import { Storage, signal, untracked } from "nsh";
import { type AppError, reason } from "../services/error";
import { nowMs } from "../services/time";
import { type Release, type Support, service } from "../services/updater";
import { spawnTask } from "./tasks";

export const CHECKED_KEY = "app.update.checked_at";

export const CHECK_EVERY_MS = 24 * 60 * 60 * 1000;

export type Retry = "check" | "download" | "install";

export type UpdatePhase =
  | { readonly kind: "notConfigured" }
  | { readonly kind: "unsupported"; readonly why: string }
  | { readonly kind: "idle" }
  | { readonly kind: "checking" }
  | { readonly kind: "upToDate" }
  | { readonly kind: "available"; readonly release: Release }
  | { readonly kind: "downloading"; readonly version: string; readonly received: number; readonly total: number | null }
  | { readonly kind: "ready"; readonly version: string }
  | { readonly kind: "installing" }
  | { readonly kind: "failed"; readonly message: string; readonly retry: Retry };

interface Update {
  readonly phase: UpdatePhase | null;
  readonly release: Release | null;
}

const NONE: Update = { phase: null, release: null };

const state = signal<Update>(NONE);

export function initial(support: Support): UpdatePhase {
  switch (support.kind) {
    case "configured":
      return { kind: "idle" };
    case "notConfigured":
      return { kind: "notConfigured" };
    case "unsupported":
      return { kind: "unsupported", why: support.why };
  }
}

export function busy(phase: UpdatePhase): boolean {
  return phase.kind === "checking" || phase.kind === "downloading" || phase.kind === "installing";
}

export function phase(): UpdatePhase {
  return state().phase ?? initial(service().support());
}

export function currentVersion(): string {
  return service().currentVersion();
}

function set(next: UpdatePhase): void {
  state.update((current) => ({ ...current, phase: next }));
}

function failed(error: AppError, retry: Retry): UpdatePhase {
  return { kind: "failed", message: reason(error), retry };
}

function run(name: string, work: () => Promise<void>): void {
  spawnTask(name, work);
}

function mayStart(): boolean {
  const now = phase();
  return !busy(now) && now.kind !== "notConfigured" && now.kind !== "unsupported";
}

export function check(): void {
  if (!mayStart()) return;
  set({ kind: "checking" });
  void Storage.setItem(CHECKED_KEY, String(nowMs())).catch(() => undefined);
  run("Update check", async () => {
    try {
      const release = await service().check();
      state.update((current) => ({ ...current, release }));
      set(release ? { kind: "available", release } : { kind: "upToDate" });
    } catch (error) {
      set(failed(error as AppError, "check"));
    }
  });
}

export function download(): void {
  const release = untracked(state).release;
  if (!release || !mayStart()) return;
  const version = release.version;
  set({ kind: "downloading", version, received: 0, total: release.size });
  run("Update download", async () => {
    try {
      await service().download((received, total) => set({ kind: "downloading", version, received, total }));
      set({ kind: "ready", version });
    } catch (error) {
      set(failed(error as AppError, "download"));
    }
  });
}

export function install(): void {
  const now = phase();
  if (now.kind !== "ready" && !(now.kind === "failed" && now.retry === "install")) return;
  set({ kind: "installing" });
  run("Update install", async () => {
    try {
      await service().installAndRestart();
    } catch (error) {
      set(failed(error as AppError, "install"));
    }
  });
}

export function retry(): void {
  const now = phase();
  if (now.kind !== "failed") return;
  switch (now.retry) {
    case "check":
      set({ kind: "idle" });
      check();
      break;
    case "download":
      set({ kind: "idle" });
      download();
      break;
    case "install":
      install();
      break;
  }
}

export function due(lastMs: number | null, nowMs: number): boolean {
  return lastMs === null || nowMs - lastMs >= CHECK_EVERY_MS || nowMs < lastMs;
}

export async function checkAtLaunch(): Promise<void> {
  const raw = await Storage.getItem(CHECKED_KEY);
  const last = raw === null ? null : Number(raw);
  const lastMs = last !== null && Number.isFinite(last) ? last : null;
  if (untracked(phase).kind === "idle" && due(lastMs, nowMs())) check();
}
