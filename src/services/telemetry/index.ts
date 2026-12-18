import { appError, asAppError, type AppError, reason } from "../error";
import { client, post, send, withHeader, bytes, type HttpResponse } from "../http";
import { info } from "../manifest";
import { nowMs } from "../time";
import { encode, logsUrl, type LogRecord } from "./otlp";

export type TelemetryMode = "off" | "local" | "remote";

export const TELEMETRY_MODES: readonly TelemetryMode[] = ["off", "local", "remote"];

export const BATCH_MAX = 20;
export const FLUSH_AFTER_MS = 5_000;
const QUEUE_MAX = 500;

export interface TelemetryStatus {
  readonly mode: TelemetryMode;
  readonly endpoint: string;
  readonly queued: number;
  readonly sent: number;
  readonly lastError: string | null;
}

interface Gate {
  mode: TelemetryMode;
  endpoint: string;
  queue: LogRecord[];
  sent: number;
  lastError: string | null;
  inFlight: boolean;
}

const gate: Gate = { mode: "off", endpoint: "", queue: [], sent: 0, lastError: null, inFlight: false };

export function configure(mode: TelemetryMode, endpoint: string): void {
  gate.mode = mode;
  gate.endpoint = endpoint;
  if (mode !== "remote") {
    gate.queue = [];
    gate.lastError = null;
  }
}

export function mode(): TelemetryMode {
  return gate.mode;
}

export function status(): TelemetryStatus {
  return {
    mode: gate.mode,
    endpoint: gate.endpoint,
    queued: gate.queue.length,
    sent: gate.sent,
    lastError: gate.lastError,
  };
}

export function admit(severity: string, body: string, attributes: unknown): boolean {
  if (gate.mode !== "remote") return gate.mode !== "off";
  gate.queue.push({ severity, body, attributes, atMs: nowMs() });
  if (gate.queue.length > QUEUE_MAX) gate.queue.splice(0, gate.queue.length - QUEUE_MAX);
  if (gate.queue.length >= BATCH_MAX) scheduleFlush(0);
  else if (!gate.inFlight) scheduleFlush(FLUSH_AFTER_MS);
  return true;
}

function scheduleFlush(delayMs: number): void {
  gate.inFlight = true;
  const run = () => {
    void flush()
      .catch(() => undefined)
      .finally(() => {
        gate.inFlight = false;
      });
  };
  if (delayMs === 0) run();
  else setTimeout(run, delayMs);
}

function failed(reason: string, batch: LogRecord[]): AppError {
  gate.queue = [...batch, ...gate.queue];
  gate.lastError = reason;
  return appError("telemetry", "Telemetry could not be sent").withDetail(reason);
}

export async function flush(): Promise<number> {
  const batch = gate.queue;
  gate.queue = [];
  if (batch.length === 0) return 0;
  if (gate.endpoint === "") throw failed("no collector endpoint is configured", batch);
  const app = info();
  const request = withHeader(
    post(logsUrl(gate.endpoint), bytes(encode(batch, app.name, app.version))),
    "Content-Type",
    "application/json",
  );
  let response: HttpResponse;
  try {
    response = await send(client(), request);
  } catch (error) {
    throw failed(reason(asAppError(error)), batch);
  }
  if (!response.ok) throw failed(`status ${response.status}`, batch);
  gate.sent += batch.length;
  gate.lastError = null;
  return batch.length;
}
