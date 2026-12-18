import { readFile } from "fs/promises";
import process from "process";

export type Level = "info" | "warn" | "error";

export interface LogLine {
  readonly level: Level;
  readonly message: string;
  readonly atMs: number;
}

export const RING_MAX = 500;

const LEVELS: readonly Level[] = ["info", "warn", "error"];

const ring: LogLine[] = [];

export function write(level: Level, message: string): void {
  ring.push({ level, message, atMs: Date.now() });
  if (ring.length > RING_MAX) ring.splice(0, ring.length - RING_MAX);
  console[level](message);
}

export function logInfo(message: string): void {
  write("info", message);
}

export function logWarn(message: string): void {
  write("warn", message);
}

export function logError(message: string): void {
  write("error", message);
}

export function logTail(lines: number): LogLine[] {
  return ring.slice(Math.max(0, ring.length - lines));
}

export function clearLog(): void {
  ring.length = 0;
}

export function dataDir(): string | null {
  return process.dataDir;
}

export function logsDir(): string | null {
  return process.dataDir === null ? null : `${process.dataDir}/logs`;
}

export function logFile(): string | null {
  return process.logFile;
}

const LINE = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z) +(\w+) +([^:]*): (.*)$/;

export function parseLogLine(line: string): LogLine | null {
  const match = LINE.exec(line);
  if (!match) return null;
  const level = match[2].toLowerCase();
  return {
    level: LEVELS.find((known) => known === level) ?? "info",
    message: match[4],
    atMs: Date.parse(match[1]),
  };
}

export async function logFileTail(lines: number): Promise<LogLine[]> {
  const file = process.logFile;
  if (file === null) return [];
  const text = await readFile(file, "utf8");
  const ending = text.endsWith("\n") ? text.slice(0, -1) : text;
  if (ending === "") return [];
  return ending.split("\n").slice(-lines).map(parseLogLine).filter((line): line is LogLine => line !== null);
}
