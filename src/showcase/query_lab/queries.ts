import { QueryClient } from "nsh-query";
import { cacheTick } from "./state";

export const labClient = new QueryClient();
labClient.getQueryCache().subscribe(() => cacheTick.update((n) => n + 1));
labClient.getMutationCache().subscribe(() => cacheTick.update((n) => n + 1));

export function labKey(...parts: string[]): readonly string[] {
  return ["lab", ...parts];
}

export const DEFAULT_STALE_MS = 30_000;
