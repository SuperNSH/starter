import type { CrashReport } from "starter-native";

const reports = new Map<string, CrashReport[]>();
let dirKey = "";
let version = "";
let phase = "Starting";
let seq = 0;

function bucket(dir: string): CrashReport[] {
  const existing = reports.get(dir);
  if (existing !== undefined) return existing;
  const fresh: CrashReport[] = [];
  reports.set(dir, fresh);
  return fresh;
}

function make(message: string, location: string, backtrace: string, thread: string, appVersion: string): CrashReport {
  seq += 1;
  return {
    id: `crash-1000-1-${seq}`,
    message,
    location,
    backtrace,
    app_version: appVersion,
    phase,
    thread,
    timestamp: `2026-01-01T00:00:${String(seq).padStart(2, "0")}+00:00`,
    os: "macos",
    arch: "aarch64",
  };
}

export function crashStub(): Record<string, (...args: never[]) => unknown> {
  return {
    "Crash.install": (dir: string | null, appVersion: string) => {
      dirKey = dir ?? "";
      version = appVersion;
    },
    "Crash.setPhase": (next: string) => {
      phase = next;
    },
    "Crash.triggerTestPanic": () => {
      bucket(dirKey).push(make("Test panic from the app (background thread)", "src/lib.rs:1:1", "", "crash-test", version));
    },
    "Crash.report": (message: string, location: string, backtrace: string, thread: string, appVersion: string) =>
      make(message, location, backtrace, thread, appVersion),
    "Crash.write": (report: CrashReport, dir: string) => {
      bucket(dir).push(report);
    },
    "Crash.pending": (dir: string) => [...bucket(dir)].reverse(),
    "Crash.delete": (dir: string, id: string) => {
      if (id.includes("/") || id.includes("\\")) throw new Error(`bad crash report id ${id}`);
      const list = bucket(dir);
      const index = list.findIndex((report) => report.id === id);
      if (index < 0) throw new Error(`no crash report ${id}`);
      list.splice(index, 1);
    },
  };
}
