import { signal } from "nsh";
import { nextId } from "../services/id";
import { nowMs } from "../services/time";

export const EVENT_LOG_MAX = 100;

export const TOPIC_APP_ERROR = "app.error";
export const TOPIC_CONFIG_SAVED = "app.config";
export const TOPIC_FIRST_RUN = "app.first-run";
export const TOPIC_TASK = "app.task";

export interface BusEvent {
  readonly id: number;
  readonly topic: string;
  readonly payload: string;
  readonly atMs: number;
}

export type BusListener = (event: BusEvent) => void;

const log = signal<readonly BusEvent[]>([]);

const listeners = new Map<string, Set<BusListener>>();

export function publish(topic: string, payload: string): void {
  const event: BusEvent = { id: nextId(), topic, payload, atMs: nowMs() };
  log.update((events) => (events.length >= EVENT_LOG_MAX ? [...events.slice(events.length - (EVENT_LOG_MAX - 1)), event] : [...events, event]));
  const subscribers = listeners.get(topic);
  if (!subscribers) return;
  for (const listener of [...subscribers]) listener(event);
}

export function events(): readonly BusEvent[] {
  return log();
}

export function subscribe(topic: string, listener: BusListener): () => void {
  let set = listeners.get(topic);
  if (!set) {
    set = new Set();
    listeners.set(topic, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
  };
}
