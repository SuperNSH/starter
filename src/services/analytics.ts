import { admit } from "./telemetry";
import { nowMs } from "./time";

export interface AnalyticsEvent {
  readonly name: string;
  readonly properties: unknown;
  readonly atMs: number;
}

export interface Analytics {
  track(event: string, properties: unknown): void;
  events(): readonly AnalyticsEvent[];
  clear(): void;
}

const MEMORY_MAX = 500;

export class MemoryAnalytics implements Analytics {
  private readonly kept: AnalyticsEvent[] = [];

  track(event: string, properties: unknown): void {
    this.kept.push({ name: event, properties, atMs: nowMs() });
    if (this.kept.length > MEMORY_MAX) this.kept.splice(0, this.kept.length - MEMORY_MAX);
  }

  events(): readonly AnalyticsEvent[] {
    return [...this.kept];
  }

  clear(): void {
    this.kept.length = 0;
  }
}

const shared: Analytics = new MemoryAnalytics();
let processSink: Analytics | null = null;

export function useSinkForProcess(sink: Analytics): void {
  processSink = sink;
}

export function sink(): Analytics {
  return processSink ?? shared;
}

export function track(event: string, properties: unknown): void {
  if (admit("INFO", event, properties)) sink().track(event, properties);
}
