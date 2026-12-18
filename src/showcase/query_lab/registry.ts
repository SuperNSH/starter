export type Status = "idle" | "loadingEmpty" | "loadingWithData" | "success" | "failure" | "cancelled";

export interface Entry {
  key: string;
  status: Status;
  ageMs: number | null;
  hits: number;
  retries: number;
}

export type Sort = "key" | "status" | "age" | "hits";
export type Filter = "none" | "success" | "loadingWithData" | "failure" | "cancelled";

const RANK: Record<Status, number> = { loadingWithData: 0, loadingEmpty: 1, success: 2, failure: 3, cancelled: 4, idle: 5 };

export function passes(filter: Filter, status: Status): boolean {
  if (filter === "none") return true;
  if (filter === "loadingWithData") return status === "loadingWithData" || status === "loadingEmpty";
  return filter === status;
}

export function registry(entries: readonly Entry[], prefix: string, filter: Filter, sort: Sort): Entry[] {
  const rows = entries.filter((entry) => entry.key.startsWith(prefix) && passes(filter, entry.status));
  return rows.sort((a, b) => {
    const order =
      sort === "status"
        ? RANK[a.status] - RANK[b.status]
        : sort === "age"
          ? (b.ageMs ?? -1) - (a.ageMs ?? -1)
          : sort === "hits"
            ? b.hits - a.hits
            : 0;
    return order !== 0 ? order : a.key.localeCompare(b.key);
  });
}

export interface Summary {
  queries: number;
  failed: number;
  cached: number;
  hits: number;
  retries: number;
  mutations: number;
}

export function summary(entries: readonly Entry[], prefix: string, mutations: number): Summary {
  const own = entries.filter((entry) => entry.key.startsWith(prefix));
  return {
    queries: own.length,
    failed: own.filter((entry) => entry.status === "failure").length,
    cached: own.filter((entry) => entry.ageMs !== null).length,
    hits: own.reduce((sum, entry) => sum + entry.hits, 0),
    retries: own.reduce((sum, entry) => sum + entry.retries, 0),
    mutations,
  };
}
