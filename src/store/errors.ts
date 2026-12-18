import { signal } from "nsh";
import { type AppError, appError, asAppError } from "../services/error";
import { logError } from "../services/logging";
import { recordError } from "../services/monitoring";
import { publish, TOPIC_APP_ERROR } from "./eventBus";

export const ERROR_QUEUE_MAX = 5;

const queue = signal<readonly AppError[]>([]);

export function errors(): readonly AppError[] {
  return queue();
}

export function reportError(error: AppError | string): void {
  const reported = typeof error === "string" ? appError("internal", error) : error;
  logError(reported.toString());
  recordError(reported);
  publish(TOPIC_APP_ERROR, `${reported.message} (${reported.code})`);
  queue.update((kept) => [...kept, reported].slice(-ERROR_QUEUE_MAX));
}

export function reportCaught(error: unknown): void {
  reportError(asAppError(error));
}

export function dismissError(id: number): void {
  queue.update((kept) => kept.filter((error) => error.id !== id));
}

export function clearErrors(): void {
  queue.set([]);
}
