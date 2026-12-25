import { QueryClient, type Query } from "nsh-query";
import { nowMs } from "../../services/time";
import { cacheTick, cancelledAt } from "./state";

export const labClient = new QueryClient();
labClient.getQueryCache().subscribe(() => cacheTick.update((n) => n + 1));
labClient.getMutationCache().subscribe(() => cacheTick.update((n) => n + 1));

export function labKey(...parts: string[]): readonly string[] {
  return ["lab", ...parts];
}

export const DEFAULT_STALE_MS = 30_000;

export function cancelLoads(...parts: string[]): void {
  const queryKey = labKey(...parts);
  const running = labClient.getQueryCache().findAll({ queryKey, fetchStatus: "fetching" });
  cancelledAt.update((at) => ({ ...at, ...Object.fromEntries(running.map((query) => [query.queryHash, nowMs()])) }));
  void labClient.cancelQueries({ queryKey });
}

export function wasCancelled(query: Query | undefined): boolean {
  if (query === undefined || query.state.fetchStatus === "fetching") return false;
  const at = cancelledAt()[query.queryHash];
  return at !== undefined && at >= Math.max(query.state.dataUpdatedAt, query.state.errorUpdatedAt);
}
