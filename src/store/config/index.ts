import { Storage, signal, untracked } from "nsh";
import { type AppError, asAppError } from "../../services/error";
import { logError } from "../../services/logging";
import { configure as configureTelemetry } from "../../services/telemetry";
import { reportError } from "../errors";
import { publish, TOPIC_CONFIG_SAVED, TOPIC_FIRST_RUN } from "../eventBus";
import { type AppConfig, migrate, newConfig, SCHEMA_VERSION, storedVersion, toJson } from "./migrate";

export const CONFIG_KEY = "app.config";

export const QUARANTINE_KEY = "app.config.quarantine";

export const FIRST_RUN_KEY = "app.first_run_done";

export { SCHEMA_VERSION };
export type { AppConfig };
export { migrate, newConfig, toJson };

interface Flags {
  readonly unreadable: boolean;
  readonly quarantined: string | null;
}

const NO_FLAGS: Flags = { unreadable: false, quarantined: null };

const state = signal<AppConfig>(newConfig());
const flags = signal<Flags>(NO_FLAGS);

let writes: Promise<void> = Promise.resolve();

function applied(config: AppConfig): AppConfig {
  configureTelemetry(config.telemetryMode, config.telemetryEndpoint);
  return config;
}

export async function loadConfig(): Promise<void> {
  const [raw, kept] = await Promise.all([Storage.getItem(CONFIG_KEY), Storage.getItem(QUARANTINE_KEY)]);
  const quarantined = kept === null ? null : reasonOf(kept);
  if (raw === null) {
    flags.set({ unreadable: false, quarantined });
    state.set(applied(newConfig()));
    return;
  }
  let config: AppConfig;
  try {
    config = migrate(raw);
  } catch (error) {
    const reason = await quarantine(raw, asAppError(error), kept);
    flags.set({ unreadable: true, quarantined: reason });
    state.set(applied(newConfig()));
    return;
  }
  flags.set({ unreadable: false, quarantined });
  state.set(applied(config));
  if (storedVersion(raw) !== SCHEMA_VERSION) {
    publish(TOPIC_CONFIG_SAVED, CONFIG_KEY);
    write(config);
  }
}

function reasonOf(kept: string): string | null {
  try {
    const reason = (JSON.parse(kept) as { reason?: unknown }).reason;
    return typeof reason === "string" ? reason : null;
  } catch {
    return null;
  }
}

async function quarantine(raw: string, error: AppError, kept: string | null): Promise<string> {
  const reason = error.detail ?? error.message;
  const next = JSON.stringify({ reason, document: raw });
  if (kept === next) return reason;
  logError(`config quarantined: ${reason}`);
  await Storage.setItem(QUARANTINE_KEY, next);
  return reason;
}

function write(config: AppConfig): void {
  writes = writes
    .then(() => Storage.setItem(CONFIG_KEY, toJson(config)))
    .catch((error: unknown) => {
      reportError(asAppError(error));
    });
}

export function load(): AppConfig {
  return state();
}

export function peek(): AppConfig {
  return untracked(state);
}

export function unreadable(): boolean {
  return untracked(() => flags().unreadable);
}

export function quarantined(): string | null {
  return untracked(() => flags().quarantined);
}

export function save(config: AppConfig): void {
  const current = applied({ ...config, schemaVersion: SCHEMA_VERSION });
  state.set(current);
  publish(TOPIC_CONFIG_SAVED, CONFIG_KEY);
  write(current);
}

export function update(change: (config: AppConfig) => AppConfig): void {
  save(change(peek()));
}

export function resetFirstRun(): void {
  void Storage.removeItem(FIRST_RUN_KEY).catch((error: unknown) => reportError(asAppError(error)));
  publish(TOPIC_FIRST_RUN, "reset");
}
