import { Clipboard, signal, untracked } from "nsh";
import process from "process";
import { Crash, type CrashReport } from "starter-native";
import { detailOf } from "../services/error";
import { upload as uploadReport } from "../services/crashReport";
import { info } from "../services/manifest";
import { logWarn } from "../services/logging";
import { nowMs, sleep } from "../services/time";
import * as config from "./config";
import { spawnTask } from "./tasks";

export const RETRY_DELAYS_MS: readonly number[] = [1_000, 2_000, 4_000];

export interface Upload {
  readonly inProgress: boolean;
  readonly attempt: number;
  readonly uploaded: number;
  readonly lastError: string | null;
  readonly nextRetryMs: number | null;
}

export interface Crashes {
  readonly reports: readonly CrashReport[];
  readonly upload: Upload;
}

const IDLE: Upload = { inProgress: false, attempt: 0, uploaded: 0, lastError: null, nextRetryMs: null };

const state = signal<Crashes>({ reports: [], upload: IDLE });

export function crashes(): Crashes {
  return state();
}

let processDataDir: string | null | undefined;

export function useDataDirForProcess(dir: string | null): void {
  processDataDir = dir;
}

export function dataDir(): string | null {
  return processDataDir === undefined ? process.dataDir : processDataDir;
}

export function dir(): string | null {
  const data = dataDir();
  return data === null ? null : reportsDirOf(data);
}

function reportsDirOf(dataDir: string): string {
  return `${dataDir}/crash_reports`;
}

export function install(): void {
  Crash.install(dataDir(), info().version);
}

export function setPhase(phase: string): void {
  Crash.setPhase(phase);
}

export async function refresh(): Promise<void> {
  const data = dataDir();
  const reports = data === null ? [] : await Crash.pending(data);
  state.update((current) => ({ ...current, reports }));
}

export async function remove(id: string): Promise<void> {
  const data = dataDir();
  if (data !== null) {
    try {
      await Crash.delete(data, id);
    } catch (error) {
      logWarn(`crash report ${id}: ${String(error)}`);
    }
  }
  await refresh();
}

export async function copy(id: string): Promise<void> {
  const report = untracked(state).reports.find((candidate) => candidate.id === id);
  if (report) await Clipboard.writeText(JSON.stringify(report, null, 2));
}

export async function triggerTestPanic(): Promise<void> {
  await Crash.triggerTestPanic();
  await refresh();
}

function setUpload(change: (upload: Upload) => Upload): void {
  state.update((current) => ({ ...current, upload: change(current.upload) }));
}

export async function uploadAtLaunch(): Promise<void> {
  if (config.peek().crashReportEndpoint === "") return;
  const data = dataDir();
  if (data !== null && (await Crash.pending(data)).length > 0) upload();
}

export function upload(): void {
  const endpoint = config.load().crashReportEndpoint;
  if (endpoint === "") {
    setUpload((upload) => ({ ...upload, lastError: "No endpoint set: reports stay on this device" }));
    return;
  }
  const data = dataDir();
  if (data === null) return;
  if (untracked(state).upload.inProgress) return;
  setUpload((upload) => ({ ...upload, inProgress: true, lastError: null }));
  spawnTask("crash-upload", async () => {
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
      setUpload((upload) => ({ ...upload, attempt: attempt + 1, nextRetryMs: null }));
      let failed: string | null = null;
      for (const report of await Crash.pending(data)) {
        try {
          await uploadReport(endpoint, report);
          await Crash.delete(data, report.id);
          setUpload((upload) => ({ ...upload, uploaded: upload.uploaded + 1 }));
        } catch (error) {
          failed = detailOf(error);
          break;
        }
      }
      await refresh();
      if (failed === null) {
        setUpload((upload) => ({ ...upload, lastError: null }));
        break;
      }
      const delay = RETRY_DELAYS_MS[attempt];
      setUpload((upload) => ({
        ...upload,
        lastError: failed,
        nextRetryMs: delay === undefined ? null : nowMs() + delay,
      }));
      if (delay === undefined) break;
      await sleep(delay);
    }
    setUpload((upload) => ({ ...upload, inProgress: false, nextRetryMs: null }));
  });
}
