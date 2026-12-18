import { nextId } from "./id";
import { nowMs } from "./time";

export class AppError extends Error {
  readonly id: number;
  readonly code: string;
  readonly atMs: number;
  detail?: string;
  cause?: AppError;

  constructor(code: string, message: string, detail?: string, cause?: AppError) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.detail = detail;
    this.atMs = nowMs();
    this.id = nextId();
    this.cause = cause;
  }

  withDetail(detail: string): AppError {
    return new AppError(this.code, this.message, detail, this.cause);
  }

  withCause(cause: AppError): AppError {
    return new AppError(this.code, this.message, this.detail, cause);
  }

  chain(): AppError[] {
    const out: AppError[] = [];
    let current: AppError | undefined = this;
    while (current) {
      out.push(current);
      current = current.cause;
    }
    return out;
  }

  toString(): string {
    return `${this.code}: ${this.message}`;
  }
}

export function appError(code: string, message: string): AppError {
  return new AppError(code, message);
}

export function asAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const code = typeof (error as { code?: unknown } | null)?.code === "string" ? (error as { code: string }).code : "internal";
  const message = error instanceof Error ? error.message : String(error);
  return new AppError(code, message);
}

export function reason(error: AppError): string {
  return error.detail === undefined ? error.message : `${error.message}: ${error.detail}`;
}

export function describe(error: unknown): string {
  if (error instanceof AppError) return error.detail ? `${error}: ${error.detail}` : error.toString();
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

export function storageError(error: unknown): AppError {
  return new AppError("storage", "The app's storage is full").withDetail(String(error));
}

export function detailOf(error: unknown): string {
  return error instanceof AppError && error.detail !== undefined ? error.detail : String(error);
}
