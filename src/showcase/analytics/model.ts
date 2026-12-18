import { cents, deltaLabel, fixedHalfEven, money, niceCeiling, pointsLabel, thousands } from "./format";

export { cents, money, niceCeiling, thousands };

export const REGIONS = ["North America", "Europe", "Asia Pacific", "Latin America"] as const;
export const CHANNELS = ["Web", "Mobile", "Partner", "Retail"] as const;

const CUSTOMERS = [
  "Acme Corp", "Birch & Co", "Cobalt Labs", "Dune Outfitters", "Ember Studio", "Fjord Freight", "Granite Health", "Harbor Books",
  "Indigo Foods", "Juniper Bank", "Kestrel Air", "Lumen Energy", "Maple Retail", "Nimbus Cloud", "Orchid Travel", "Pioneer Tools",
];

const FIXTURE_DAYS = 180;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function today(): Date {
  return new Date(Date.UTC(2026, 10, 26));
}

function dayBefore(days: number): Date {
  return new Date(today().getTime() - days * 86400000);
}

export function shortDate(date: Date): string {
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

export function longDate(date: Date): string {
  return `${shortDate(date)}, ${date.getUTCFullYear()}`;
}

export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export type Status = "Paid" | "Pending" | "Refunded";
const STATUS_ORDER: Record<Status, number> = { Paid: 0, Pending: 1, Refunded: 2 };

export interface Order {
  readonly id: number;
  readonly day: number;
  readonly customer: string;
  readonly region: number;
  readonly channel: number;
  readonly cents: number;
  readonly status: Status;
}

export function dateOf(order: Order): Date {
  return dayBefore(order.day);
}

export function regionName(order: Order): string {
  return REGIONS[order.region];
}

export function channelName(order: Order): string {
  return CHANNELS[order.channel];
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = (Math.imul(t ^ (t >>> 15), t | 1) >>> 0);
    t = (t ^ (t + Math.imul(t ^ (t >>> 7), t | 61))) >>> 0;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(r: number, n: number): number {
  return Math.min(Math.trunc(r * n), n - 1);
}

export function fixture(): Order[] {
  const rand = seeded(2026);
  const orders: Order[] = [];
  let id = 10000 + FIXTURE_DAYS * 8;
  for (let day = 0; day < FIXTURE_DAYS; day++) {
    const growth = 1 - (day / FIXTURE_DAYS) * 0.35;
    const weekend = day % 7 === 1 || day % 7 === 2;
    const count = Math.trunc((3 + 6 * rand()) * growth * (weekend ? 0.6 : 1)) + 1;
    for (let n = 0; n < count; n++) {
      const r = rand();
      const status: Status = r < 0.07 ? "Refunded" : r < 0.15 ? "Pending" : "Paid";
      const customer = CUSTOMERS[pick(rand(), CUSTOMERS.length)];
      const region = pick(rand() * Math.sqrt(rand()), REGIONS.length);
      const channel = pick(rand(), CHANNELS.length);
      const amount = Math.trunc(2000 + 48000 * rand() * rand() + 4000 * rand()) * 10;
      orders.push({ id, day, customer, region, channel, cents: amount, status });
      id -= 1;
    }
  }
  return orders;
}

let memo: Order[] | null = null;

export function orders(): readonly Order[] {
  if (memo === null) memo = fixture();
  return memo;
}

export type Range = "7d" | "30d" | "90d";
export const RANGES: readonly Range[] = ["7d", "30d", "90d"];
export const DEFAULT_RANGE: Range = "30d";

export function daysOf(range: Range): number {
  return range === "7d" ? 7 : range === "30d" ? 30 : 90;
}

export interface Filter {
  readonly range: Range;
  readonly region: number | null;
  readonly channel: number | null;
  readonly search: string;
}

export const DEFAULT_FILTER: Filter = { range: DEFAULT_RANGE, region: null, channel: null, search: "" };

function inSegment(filter: Filter, order: Order): boolean {
  const query = filter.search.trim().toLowerCase();
  return (
    (filter.region === null || order.region === filter.region) &&
    (filter.channel === null || order.channel === filter.channel) &&
    (query === "" || order.customer.toLowerCase().includes(query) || String(order.id).includes(query))
  );
}

export function current(all: readonly Order[], filter: Filter): Order[] {
  const days = daysOf(filter.range);
  return all.filter((o) => o.day < days && inSegment(filter, o));
}

export function previous(all: readonly Order[], filter: Filter): Order[] {
  const days = daysOf(filter.range);
  return all.filter((o) => o.day >= days && o.day < days * 2 && inSegment(filter, o));
}

function revenue(rows: readonly Order[]): number {
  return rows.filter((o) => o.status === "Paid").reduce((sum, o) => sum + o.cents, 0);
}

function figure(kind: number, rows: readonly Order[]): number {
  const paid = rows.filter((o) => o.status === "Paid").length;
  if (kind === 0) return revenue(rows) / 100;
  if (kind === 1) return rows.length;
  if (kind === 2 && paid > 0) return revenue(rows) / 100 / paid;
  if (kind === 3 && rows.length > 0) return (rows.filter((o) => o.status === "Refunded").length / rows.length) * 100;
  return 0;
}

export interface Kpi {
  readonly key: "revenue" | "orders" | "aov" | "refunds";
  readonly value: string;
  readonly delta: number | null;
  readonly points: boolean;
  readonly lowerIsBetter: boolean;
  readonly spark: readonly number[];
}

const KPI_KEYS = ["revenue", "orders", "aov", "refunds"] as const;

export function kpis(all: readonly Order[], filter: Filter): Kpi[] {
  const now = current(all, filter);
  const before = previous(all, filter);
  const days = daysOf(filter.range);
  return KPI_KEYS.map((key, kind) => {
    const value = figure(kind, now);
    const prior = figure(kind, before);
    const spark: number[] = [];
    for (let day = days - 1; day >= 0; day--) spark.push(figure(kind, now.filter((o) => o.day === day)));
    const delta = kind === 3 ? (prior > 0 ? value - prior : null) : prior > 0 ? ((value - prior) / prior) * 100 : null;
    const shown = kind === 0 || kind === 2 ? money(value) : kind === 1 ? thousands(Math.trunc(value)) : `${fixedHalfEven(value, 1)}%`;
    return { key, value: shown, delta, points: kind === 3, lowerIsBetter: kind === 3, spark };
  });
}

export function deltaText(kpi: Kpi, delta: number): string {
  return kpi.points ? pointsLabel(delta) : deltaLabel(delta);
}

export function dailyRevenue(all: readonly Order[], filter: Filter): number[] {
  const now = current(all, filter);
  const days = daysOf(filter.range);
  const series: number[] = [];
  for (let day = days - 1; day >= 0; day--) series.push(revenue(now.filter((o) => o.day === day)) / 100);
  return series;
}

export function split(all: readonly Order[], filter: Filter, names: number, part: (o: Order) => number): number[] {
  const now = current(all, filter);
  return Array.from({ length: names }, (_, at) => revenue(now.filter((o) => part(o) === at)) / 100);
}

export type SortKey = "order" | "customer" | "region" | "channel" | "date" | "amount" | "status";

export interface Sort {
  readonly key: SortKey;
  readonly ascending: boolean;
}

export const DEFAULT_SORT: Sort = { key: "date", ascending: false };

export function pressed(sort: Sort, key: SortKey): Sort {
  return sort.key === key ? { key, ascending: !sort.ascending } : { key, ascending: true };
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function byKey(a: Order, b: Order, key: SortKey): number {
  switch (key) {
    case "order":
      return a.id - b.id;
    case "customer":
      return compareText(a.customer, b.customer);
    case "region":
      return compareText(regionName(a), regionName(b));
    case "channel":
      return compareText(channelName(a), channelName(b));
    case "date":
      return b.day - a.day;
    case "amount":
      return a.cents - b.cents;
    case "status":
      return STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
  }
}

export function sorted(all: readonly Order[], filter: Filter, sort: Sort): Order[] {
  const rows = current(all, filter);
  const sign = sort.ascending ? 1 : -1;
  return rows.sort((a, b) => {
    const by = byKey(a, b, sort.key) || a.id - b.id;
    return by * sign;
  });
}

function quote(field: string): string {
  return field.includes(",") ? `"${field.replaceAll('"', '""')}"` : field;
}

export function csv(rows: readonly Order[]): string {
  let out = "order,date,customer,region,channel,amount,status\n";
  for (const o of rows) {
    out += `${o.id},${isoDate(dateOf(o))},${quote(o.customer)},${quote(regionName(o))},${channelName(o)},${(o.cents / 100).toFixed(2)},${o.status}\n`;
  }
  return out;
}
