import { platform } from "nsh";
import { SecureStorage, type BackendFactory, type StoredEntry } from "nsh-secure-storage";
import { memoryBackend } from "nsh-secure-storage/memory";
import { rustBackend } from "nsh-secure-storage/rust";
import { appError, type AppError } from "./error";

let factory: BackendFactory | null = null;
let made: SecureStorage | null = null;

export function useBackendForProcess(backend: BackendFactory): void {
  factory = backend;
  made = null;
}

export function useMemoryForProcess(): void {
  useBackendForProcess(memoryBackend());
}

export function storeName(): string {
  if (factory) return "memory";
  switch (platform.os) {
    case "macos":
    case "ios":
      return "keychain";
    case "android":
      return "keystore";
    case "web":
      return "browser";
    case "windows":
      return "credential_manager";
    case "linux":
      return "secret_service";
    default:
      return "none";
  }
}

function store(): SecureStorage {
  if (!made) made = new SecureStorage({ backend: factory ?? rustBackend });
  return made;
}

function failed(error: unknown): AppError {
  return appError("secret_store", "The secret store could not be reached").withDetail(String(error));
}

export async function read(key: string): Promise<string | null> {
  try {
    return await store().read({ key });
  } catch (error) {
    throw failed(error);
  }
}

export async function write(key: string, value: string | null): Promise<void> {
  try {
    await store().write({ key, value });
  } catch (error) {
    throw failed(error);
  }
}

export async function readAll(): Promise<readonly StoredEntry[]> {
  try {
    return await store().readAll();
  } catch (error) {
    throw failed(error);
  }
}
