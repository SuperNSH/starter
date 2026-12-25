import { Clipboard, computed, effect, signal } from "nsh";
import type { Accessor, Signal } from "nsh";
import { t } from "nsh/i18n";
import { notify } from "../../ui/Toast";
import { csv, DEFAULT_SORT, kpis, orders, sorted, type Filter, type Kpi, type Order, type Range, type Sort } from "./model";

export const PAGE_SIZE = 8;

export type Preview = "live" | "loading" | "empty" | "error";
export type Density = "compact" | "comfortable";

export function rowHeight(density: Density): number {
  return density === "compact" ? 32 : 44;
}

export function stepped(cursor: number | null, delta: number, len: number): number | null {
  const last = len - 1;
  if (last < 0) return null;
  if (cursor === null) return delta < 0 ? last : 0;
  return Math.min(Math.max(cursor + delta, 0), last);
}

export interface Workspace {
  readonly range: Signal<Range>;
  readonly region: Signal<number | null>;
  readonly channel: Signal<number | null>;
  readonly search: Signal<string>;
  readonly sort: Signal<Sort>;
  readonly page: Signal<number>;
  readonly selected: Signal<number | null>;
  readonly density: Signal<Density>;
  readonly cursor: Signal<number | null>;
  readonly sheetOpen: Signal<boolean>;
  readonly preview: Signal<Preview>;
  readonly copied: () => number | null;
  readonly filter: Accessor<Filter>;
  readonly kpis: Accessor<Kpi[]>;
  readonly rows: Accessor<number[]>;
  readonly shown: () => Preview;
  readonly pages: () => number;
  readonly pageRows: () => number[];
  readonly open: (id: number) => void;
  readonly step: (delta: number) => void;
  readonly highlighted: () => number | null;
  readonly openHighlighted: () => void;
  readonly clearFilters: () => void;
  readonly retry: () => void;
  readonly exportCsv: () => void;
  readonly orderOf: (id: number) => Order | undefined;
}

export function createWorkspace(): Workspace {
  const range = signal<Range>("30d");
  const region = signal<number | null>(null);
  const channel = signal<number | null>(null);
  const search = signal("");
  const sort = signal<Sort>(DEFAULT_SORT);
  const page = signal(0);
  const selected = signal<number | null>(null);
  const density = signal<Density>("comfortable");
  const cursor = signal<number | null>(null);
  const sheetOpen = signal(false);
  const preview = signal<Preview>("live");
  const exported = signal<readonly number[] | null>(null);

  const filter = computed<Filter>(() => ({
    range: range(),
    region: region(),
    channel: channel(),
    search: search(),
  }));
  const kpiMemo = computed(() => kpis(orders(), filter()));
  const rows = computed(() => sorted(orders(), filter(), sort()).map((o) => o.id));

  effect(() => {
    filter();
    sort();
    page.set(0);
    cursor.set(null);
  });

  const shown = (): Preview => (preview() === "live" && rows().length === 0 ? "empty" : preview());
  const copied = (): number | null => (exported() === rows() ? rows().length : null);
  const pages = (): number => Math.max(1, Math.ceil(rows().length / PAGE_SIZE));
  const pageRows = (): number[] => rows().slice(page() * PAGE_SIZE, page() * PAGE_SIZE + PAGE_SIZE);

  const open = (id: number): void => {
    const at = rows().indexOf(id);
    cursor.set(at === -1 ? null : at);
    selected.set(id);
    sheetOpen.set(true);
  };

  const step = (delta: number): void => {
    const at = stepped(cursor(), delta, rows().length);
    if (at === null) return;
    cursor.set(at);
    page.set(Math.floor(at / PAGE_SIZE));
  };

  const highlighted = (): number | null => {
    const at = cursor();
    return at === null ? null : (rows()[at] ?? null);
  };

  const openHighlighted = (): void => {
    const id = highlighted();
    if (id !== null) open(id);
  };

  const clearFilters = (): void => {
    region.set(null);
    channel.set(null);
    search.set("");
    preview.set("live");
  };

  const retry = (): void => {
    preview.set("loading");
    setTimeout(() => preview.set("live"), 800);
  };

  const exportCsv = (): void => {
    const rowsNow = sorted(orders(), filter(), sort());
    void Clipboard.writeText(csv(rowsNow));
    exported.set(rows());
    notify(t("analytics.table.copied", { n: rowsNow.length }));
  };

  return {
    range,
    region,
    channel,
    search,
    sort,
    page,
    selected,
    density,
    cursor,
    sheetOpen,
    preview,
    copied,
    filter,
    kpis: kpiMemo,
    rows,
    shown,
    pages,
    pageRows,
    open,
    step,
    highlighted,
    openHighlighted,
    clearFilters,
    retry,
    exportCsv,
    orderOf: (id) => orders().find((o) => o.id === id),
  };
}

