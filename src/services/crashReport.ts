import type { CrashReport } from "starter-native";
import { appError } from "./error";
import { client, post, send, withHeader } from "./http";

export type { CrashReport };

export const MESSAGE_MAX = 2048;
export const BACKTRACE_MAX = 8192;

export function reportsDir(dataDir: string): string {
  return `${dataDir}/crash_reports`;
}

export function scrubHome(text: string, home: string): string {
  return home === "" ? text : text.split(home).join("~");
}

export function scrub(text: string, home: string, max: number): string {
  return [...scrubHome(text, home)].slice(0, max).join("");
}

export function reportId(id: string): string | null {
  return id.includes("/") || id.includes("\\") ? null : id;
}

export function newestFirst(a: CrashReport, b: CrashReport): number {
  return b.timestamp.localeCompare(a.timestamp) || b.id.localeCompare(a.id);
}

export async function upload(endpoint: string, report: CrashReport): Promise<void> {
  const request = withHeader(post(endpoint, JSON.stringify(report)), "Content-Type", "application/json");
  const status = (await send(client(), request)).status;
  if (status < 200 || status >= 300) {
    throw appError("network", "The crash report was refused").withDetail(`status ${status}`);
  }
}
