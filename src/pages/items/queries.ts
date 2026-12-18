import { QueryClient, useQuery } from "nsh-query";
import { ApiError, post, posts } from "../../services/fakeApi";
import { t } from "nsh/i18n";

const STALE_MS = 30_000;

export const itemsClient = new QueryClient();

export function useItems() {
  return useQuery(() => ({
    queryKey: ["items"],
    queryFn: () => posts(),
    staleTime: STALE_MS,
    retry: 1,
    retryDelay: 200,
  }), itemsClient);
}

export function useItem(id: number) {
  return useQuery(() => ({
    queryKey: ["item", String(id)],
    queryFn: () => post(id),
    staleTime: STALE_MS,
    retry: 1,
    retryDelay: 200,
  }), itemsClient);
}

export function errorText(error: unknown): string {
  if (error instanceof ApiError && error.kind === "offline") return t("items.error.offline");
  if (error instanceof ApiError && error.kind === "notFound") return t("items.error.not_found");
  return t("items.error.failed");
}
