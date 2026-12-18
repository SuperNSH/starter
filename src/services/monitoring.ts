import type { AppError } from "./error";
import { admit } from "./telemetry";
import { nowMs } from "./time";

export interface RecordedError {
  readonly error: AppError;
  readonly atMs: number;
}

export interface Breadcrumb {
  readonly message: string;
  readonly atMs: number;
}

export interface Monitoring {
  recordError(error: AppError): void;
  breadcrumb(message: string): void;
  errors(): readonly RecordedError[];
  breadcrumbs(): readonly Breadcrumb[];
  clear(): void;
}

const MEMORY_MAX = 200;

export class MemoryMonitoring implements Monitoring {
  private readonly keptErrors: RecordedError[] = [];
  private readonly keptCrumbs: Breadcrumb[] = [];

  recordError(error: AppError): void {
    this.keptErrors.push({ error, atMs: nowMs() });
    if (this.keptErrors.length > MEMORY_MAX) this.keptErrors.splice(0, this.keptErrors.length - MEMORY_MAX);
  }

  breadcrumb(message: string): void {
    this.keptCrumbs.push({ message, atMs: nowMs() });
    if (this.keptCrumbs.length > MEMORY_MAX) this.keptCrumbs.splice(0, this.keptCrumbs.length - MEMORY_MAX);
  }

  errors(): readonly RecordedError[] {
    return [...this.keptErrors];
  }

  breadcrumbs(): readonly Breadcrumb[] {
    return [...this.keptCrumbs];
  }

  clear(): void {
    this.keptErrors.length = 0;
    this.keptCrumbs.length = 0;
  }
}

const shared: Monitoring = new MemoryMonitoring();
let processSink: Monitoring | null = null;

export function useSinkForProcess(sink: Monitoring): void {
  processSink = sink;
}

export function sink(): Monitoring {
  return processSink ?? shared;
}

export function breadcrumb(message: string): void {
  if (admit("INFO", message, { kind: "breadcrumb" })) sink().breadcrumb(message);
}

export function recordError(error: AppError): void {
  if (admit("ERROR", error.message, { code: error.code, detail: error.detail ?? null })) sink().recordError(error);
}
