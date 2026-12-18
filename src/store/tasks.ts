import { signal, untracked } from "nsh";
import { nextId } from "../services/id";
import { logInfo } from "../services/logging";
import { nowMs } from "../services/time";
import { isAbort } from "../services/time";
import { publish, TOPIC_TASK } from "./eventBus";

export const TASK_LOG_MAX = 50;

export type TaskState = "running" | "done" | "cancelled";

export interface TaskInfo {
  readonly id: number;
  readonly name: string;
  readonly state: TaskState;
  readonly startedMs: number;
  readonly endedMs: number | null;
}

export interface TaskHandle {
  readonly id: number;
  cancel(): void;
}

export type TaskBody = (signal: AbortSignal) => Promise<void> | void;

const log = signal<readonly TaskInfo[]>([]);

interface Live {
  readonly controller: AbortController;
  cancelled: boolean;
}

const live = new Map<number, Live>();

export function tasks(): readonly TaskInfo[] {
  return log();
}

function taskName(id: number): string {
  return untracked(log).find((info) => info.id === id)?.name ?? "";
}

function record(id: number, state: TaskState, name: string): void {
  const ended = nowMs();
  log.update((kept) => kept.map((info) => (info.id === id ? { ...info, state, endedMs: ended } : info)));
  publish(TOPIC_TASK, `${state} ${name}`);
  logInfo(`task ${id} ${name} ${state}`);
}

function complete(id: number): void {
  live.delete(id);
  record(id, "done", taskName(id));
}

export function spawnTask(name: string, body: TaskBody): TaskHandle {
  const id = nextId();
  const info: TaskInfo = { id, name, state: "running", startedMs: nowMs(), endedMs: null };
  const controller = new AbortController();
  const handle: TaskHandle = { id, cancel: () => cancel(id) };
  log.update((kept) => {
    const next = [...kept, info];
    if (next.length <= TASK_LOG_MAX) return next;
    const dropAt = next.findIndex((task) => task.state !== "running");
    return next.filter((_, at) => at !== (dropAt < 0 ? 0 : dropAt));
  });
  live.set(id, { controller, cancelled: false });
  publish(TOPIC_TASK, `running ${name}`);
  logInfo(`task ${id} ${name} started`);
  void (async () => {
    try {
      await body(controller.signal);
    } catch (error) {
      if (!isAbort(error) && !controller.signal.aborted) logInfo(`task ${id} ${name} failed: ${String(error)}`);
    }
    if (live.get(id)) complete(id);
  })();
  return handle;
}

export function cancel(id: number): void {
  const running = live.get(id);
  if (!running) return;
  live.delete(id);
  running.controller.abort();
  record(id, "cancelled", taskName(id));
}

export function cancelAll(): number {
  const running = [...live.keys()];
  const count = running.length;
  for (const id of running) {
    live.get(id)?.controller.abort();
    live.delete(id);
  }
  for (const id of running) record(id, "cancelled", taskName(id));
  logInfo(`drained ${count} tasks`);
  return count;
}
