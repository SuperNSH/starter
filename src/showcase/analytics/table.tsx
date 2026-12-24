import { Badge, Card } from "../../ui/Layout";
import { Button, buttonFontSize } from "../../ui/Button";
import { TabBar } from "../../ui/Tabs";
import { effect, signal, Image, Text, View, token , keymap } from "nsh";
import type { ViewRef } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { SkeletonOf, Skeleton } from "../../ui/Layout";
import { SectionTitle } from "../../ui/Text";
import { Muted } from "../../ui/Text";
import { cents, channelName, dateOf, regionName, shortDate, thousands, type Order, type SortKey, type Status } from "./model";
import { DENSITIES, PAGE_SIZE, rowHeight, type Workspace } from "./state";
import { pressed } from "./model";
import { ARROW_DOWN, ARROW_UP, svgUri } from "../../ui/Icons";
import * as design from "../../ui/Design";


interface Column {
  readonly key: SortKey;
  readonly title: string;
  readonly label: TranslationKey;
  readonly width: number | null;
  readonly narrow: boolean;
  readonly numeric: boolean;
}

const COLUMNS: readonly Column[] = [
  { key: "order", title: "Order", label: "analytics.column.order", width: 76, narrow: true, numeric: false },
  { key: "date", title: "Date", label: "analytics.column.date", width: 72, narrow: false, numeric: false },
  { key: "customer", title: "Customer", label: "analytics.column.customer", width: null, narrow: true, numeric: false },
  { key: "region", title: "Region", label: "analytics.column.region", width: 120, narrow: false, numeric: false },
  { key: "channel", title: "Channel", label: "analytics.column.channel", width: 80, narrow: false, numeric: false },
  { key: "amount", title: "Amount", label: "analytics.column.amount", width: 100, narrow: true, numeric: true },
  { key: "status", title: "Status", label: "analytics.column.status", width: 92, narrow: false, numeric: false },
];

const STATUS_KEYS: Record<Status, TranslationKey> = {
  Paid: "analytics.status.paid",
  Pending: "analytics.status.pending",
  Refunded: "analytics.status.refunded",
};

function statusLabel(status: Status): string {
  return t(STATUS_KEYS[status]);
}

function valueOf(order: Order, key: SortKey): string {
  switch (key) {
    case "order":
      return `#${order.id}`;
    case "date":
      return shortDate(dateOf(order));
    case "customer":
      return order.customer;
    case "region":
      return regionName(order);
    case "channel":
      return channelName(order);
    case "amount":
      return cents(order.cents);
    case "status":
      return statusLabel(order.status);
  }
}

export function StatusBadge(props: { status: Status }): JSX.Element {
  const tone = props.status === "Paid" ? "success" : props.status === "Pending" ? "warning" : "danger";
  return <Badge tone={tone}>{statusLabel(props.status)}</Badge>;
}

function cellStyle(column: Column) {
  return column.width === null ? { flexGrow: 1, minWidth: 96 } : { width: column.width };
}

function HeaderCell(props: { ws: Workspace; column: Column }): JSX.Element {
  const sort = () => props.ws.sort();
  const sorted = () => sort().key === props.column.key;
  return (
    <View style={cellStyle(props.column)} class={`flex-row items-center px-2 ${props.column.numeric ? "justify-end" : ""}`}>
      <Button variant="ghost" size="small" style={{ paddingHorizontal: 0 }} name={`Sort by ${props.column.title}`} onPress={() => props.ws.sort.set(pressed(props.ws.sort(), props.column.key))}>
        <View class="flex-row items-center gap-1">
          <Text style={{ color: token("foreground"), fontSize: buttonFontSize("small"), fontWeight: design.weight.medium, numberOfLines: 1 }}>{t(props.column.label)}</Text>
          {sorted() ? <Image src={svgUri(sort().ascending ? ARROW_UP : ARROW_DOWN)} style={{ width: design.demo.icon.trend, height: design.demo.icon.trend, tintColor: token("foreground") }} /> : null}
        </View>
      </Button>
    </View>
  );
}

function OrderRow(props: { ws: Workspace; id: number; wide: () => boolean }): JSX.Element {
  const order = () => props.ws.orderOf(props.id);
  const highlighted = () => props.ws.highlighted() === props.id;
  const shown = () => COLUMNS.filter((c) => props.wide() || c.narrow);
  return (
    <Button
      variant="ghost"
      name={`Order ${props.id}`}
      selected={highlighted()}
      onPress={() => props.ws.open(props.id)}
      class="flex-row items-center border-t border-border"
      style={{ minHeight: rowHeight(props.ws.density()), paddingHorizontal: 0, borderRadius: 0, backgroundColor: highlighted() ? token("accent") : token("card") }}
    >
      {shown().map((column) => {
        const row = order();
        if (row === undefined) return null;
        return (
          <View style={cellStyle(column)} class={`flex-row items-center px-2 ${column.numeric ? "justify-end" : ""}`}>
            {column.key === "status" ? (
              <StatusBadge status={row.status} />
            ) : (
              <Text class="tabular-nums text-card-foreground" style={{ fontSize: props.ws.density() === "compact" ? 12 : 14 }}>
                {valueOf(row, column.key)}
              </Text>
            )}
          </View>
        );
      })}
    </Button>
  );
}

function Pager(props: { ws: Workspace }): JSX.Element {
  const first = () => props.ws.page() === 0;
  const last = () => props.ws.page() + 1 >= props.ws.pages();
  return (
    <View class="flex-row flex-wrap items-center justify-between gap-2 pt-3">
      <Muted class="text-xs tabular-nums">
        {(() => {
          const total = props.ws.rows().length;
          const start = Math.min(props.ws.page() * PAGE_SIZE + 1, total);
          const end = Math.min((props.ws.page() + 1) * PAGE_SIZE, total);
          return t("analytics.table.showing", { start, end, total: thousands(total) });
        })()}
      </Muted>
      <View class="flex-row items-center gap-2">
        <Button variant="outline" size="small" name="Previous page" disabled={first()} onPress={() => props.ws.page.set(Math.max(0, props.ws.page() - 1))}>
          {t("analytics.table.previous")}
        </Button>
        <Muted class="text-xs tabular-nums">{t("analytics.table.page", { page: props.ws.page() + 1, pages: props.ws.pages() })}</Muted>
        <Button
          variant="outline"
          size="small"
          name="Next page"
          disabled={last()}
          onPress={() => {
            if (props.ws.page() + 1 < props.ws.pages()) props.ws.page.set(props.ws.page() + 1);
          }}
        >
          {t("analytics.table.next")}
        </Button>
      </View>
    </View>
  );
}

const STEPS: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -PAGE_SIZE, PageDown: PAGE_SIZE, Home: -1e9, End: 1e9 };

function DensitySwitch(props: { ws: Workspace }): JSX.Element {
  return (
    <TabBar
      selected={() => DENSITIES.indexOf(props.ws.density())}
      labels={[t("analytics.table.compact"), t("analytics.table.comfortable")]}
      onSelect={(at) => props.ws.density.set(DENSITIES[at])}
    />
  );
}

export function OrdersTable(props: { ws: Workspace }): JSX.Element {
  const ws = props.ws;
  const wide = signal(true);
  let rows: ViewRef | undefined;
  let unbindKeys: () => void = () => undefined;
  const bindKeys = (): void => {
    unbindKeys();
    const names: [string, string][] = [["down", "ArrowDown"], ["up", "ArrowUp"], ["pagedown", "PageDown"], ["pageup", "PageUp"], ["home", "Home"], ["end", "End"], ["enter", "Enter"], ["escape", "Escape"]];
    unbindKeys = keymap.bind(Object.fromEntries(names.map(([k, key]) => [k, () => onKey(key)])), { forFocus: true });
  };
  const onKey = (key: string): void => {
    const step = STEPS[key];
    if (step !== undefined) ws.step(step);
    else if (key === "Enter") ws.openHighlighted();
    else if (key === "Escape") ws.cursor.set(null);
  };
  effect(() => {
    if (!ws.sheetOpen() && ws.cursor() !== null) rows?.focus();
  });
  return (
    <Card class="gap-0" onLayout={(e) => wide.set(e.bounds.size.width >= design.demo.wide)}>
      <View class="flex-row items-center justify-between pb-2">
        <SectionTitle>{t("analytics.table.title")}</SectionTitle>
        <View class="flex-row items-center gap-3">
          <Text class="text-xs text-muted-foreground">
            {ws.copied() === null ? "" : t("analytics.table.copied", { n: ws.copied() ?? 0 })}
          </Text>
          <DensitySwitch ws={ws} />
        </View>
      </View>
      <View class="flex-row">
        {COLUMNS.filter((c) => wide() || c.narrow).map((column) => (
          <HeaderCell ws={ws} column={column} />
        ))}
      </View>
      <View
        ref={(node) => (rows = node)}
        testID="analytics-rows"
        accessibilityLabel="Orders, arrow keys move, Return opens"
        focusable
        onFocus={() => bindKeys()}
        onBlur={() => unbindKeys()}
      >
        {ws.pageRows().map((id) => (
          <OrderRow ws={ws} id={id} wide={wide} />
        ))}
      </View>
      <Pager ws={ws} />
    </Card>
  );
}

export function TableSkeleton(): JSX.Element {
  return (
    <Card>
      <Skeleton class="w-24 h-4" />
      {Array.from({ length: PAGE_SIZE }, () => (
        <SkeletonOf height={28} />
      ))}
    </Card>
  );
}
