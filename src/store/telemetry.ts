import { signal } from "nsh";
import { type AnalyticsEvent, sink, track } from "../services/analytics";
import * as telemetry from "../services/telemetry";
import type { TelemetryMode, TelemetryStatus } from "../services/telemetry";
import { logWarn } from "../services/logging";
import * as config from "./config";
import { spawnTask } from "./tasks";

const chosen = signal<TelemetryMode | null>(null);
const revision = signal(0);

function bump(): void {
  revision.update((count) => count + 1);
}

export function mode(): TelemetryMode {
  return chosen() ?? config.peek().telemetryMode;
}

export function restore(): void {
  const stored = config.peek();
  telemetry.configure(stored.telemetryMode, stored.telemetryEndpoint);
  bump();
}

export function setMode(mode: TelemetryMode): void {
  chosen.set(mode);
  const stored = config.peek();
  if (stored.telemetryMode !== mode) config.save({ ...stored, telemetryMode: mode });
  telemetry.configure(mode, stored.telemetryEndpoint);
  bump();
}

export function status(): TelemetryStatus {
  revision();
  return telemetry.status();
}

export function recent(count: number): readonly AnalyticsEvent[] {
  revision();
  const events = [...sink().events()].reverse();
  return events.slice(0, count);
}

export function refresh(): void {
  bump();
}

export function sendTestEvent(): void {
  track("test_event", { source: "diagnostics" });
  bump();
}

export function flush(): void {
  spawnTask("telemetry-flush", async () => {
    try {
      await telemetry.flush();
    } catch (error) {
      logWarn(String(error));
    }
    bump();
  });
}
