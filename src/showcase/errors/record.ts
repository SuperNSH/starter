import { signal } from "nsh";
import { nowMs } from "../../services/time";

const KEEP = 50;

export interface Entry {
  id: number;
  atMs: number;
  code: string;
  message: string;
  surface: string;
}

export function createLog() {
  const entries = signal<Entry[]>([]);
  let next = 0;
  return {
    entries,
    record(code: string, message: string, surface: string): void {
      next += 1;
      const entry: Entry = { id: next, atMs: nowMs(), code, message, surface };
      entries.set([entry, ...entries()].slice(0, KEEP));
    },
    clear(): void {
      entries.set([]);
    },
  };
}

export type Log = ReturnType<typeof createLog>;
