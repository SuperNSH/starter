import { Badge, Card, Skeleton, SkeletonOf } from "../../ui/Layout";
import { Button, buttonFontSize } from "../../ui/Button";
import { PaginationOf } from "../../ui/Pagination";
import { Segmented } from "../../ui/Segmented";
import { effect, signal, Image, Text, View, token , keymap } from "nsh";
import type { ViewRef } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Caption, SectionTitle } from "../../ui/Text";
import { rowSelectedWash } from "../../ui/State";
import { cents, channelName, dateOf, regionName, shortDate, thousands, type Order, type SortKey, type Status } from "./model";
import { PAGE_SIZE, rowHeight, type Density, type Workspace } from "./state";
import { pressed } from "./model";
import { ARROW_DOWN, ARROW_UP, svgUri } from "../../ui/Icons";
import * as design from "../../ui/Design";

interface Column {
  readonly key: SortKey;
  readonly title: string;
  readonly label: TranslationKey;
  readonly width: number;
  readonly share: number;
  readonly narrow: boolean;
  readonly numeric: boolean;
}

const COLUMNS: readonly Column[] = [
  { key: "order", title: "Order", label: "analytics.column.order", width: 76, share: 1, narrow: true, numeric: false },
  { key: "date", title: "Date", label: "analytics.column.date", width: 72, share: 1, narrow: false, numeric: false },
  { key: "customer", title: "Customer", label: "analytics.column.customer", width: 96, share: 2, narrow: true, numeric: false },
  { key: "region", title: "Region", label: "analytics.column.region", width: 120, share: 2, narrow: false, numeric: false },
  { key: "channel", title: "Channel", label: "analytics.column.channel", width: 80, share: 1, narrow: false, numeric: false },
  { key: "amount", title: "Amount", label: "analytics.column.amount", width: 100, share: 1, narrow: true, numeric: true },
  { key: "status", title: "Status", label: "analytics.column.status", width: 92, share: 1, narrow: false, numeric: false },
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
  return { flexBasis: column.width, flexGrow: column.share, flexShrink: 0, minWidth: 0 };
}

function HeaderCell(props: { ws: Workspace; column: Column }): JSX.Element {
  const sort = () => props.ws.sort();
  const sorted = () => sort().key === props.column.key;
  return (
    <View style={cellStyle(props.column)} class={`flex-row items-center ${props.column.numeric ? "justify-end" : ""}`}>
      <Button variant="ghost" size="small" style={{ paddingHorizontal: design.space.sm }} name={`Sort by ${props.column.title}`} selected={sorted()} onPress={() => props.ws.sort.set(pressed(props.ws.sort(), props.column.key))}>
        <View class="flex-row items-center gap-1">
          <Text style={{ color: token("foreground"), fontSize: buttonFontSize("small"), fontWeight: design.weight.medium, numberOfLines: 1 }}>{t(props.column.label)}</Text>
          {sorted() ? <Image src={svgUri(sort().ascending ? ARROW_UP : ARROW_DOWN)} style={{ width: design.icon.tiny, height: design.icon.tiny, tintColor: token("foreground") }} /> : null}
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
      style={{ minHeight: rowHeight(props.ws.density()), paddingHorizontal: 0, gap: 0, borderRadius: 0 }}
      selectedStyle={rowSelectedWash()}
    >
      {shown().map((column) => {
        const row = order();
        if (row === undefined) return null;
        return (
          <View style={cellStyle(column)} class={`flex-row items-center px-2 ${column.numeric ? "justify-end" : ""}`}>
            {column.key === "status" ? (
              <StatusBadge status={row.status} />
            ) : (
              <Text class={props.ws.density() === "compact" ? "tabular-nums text-xs text-card-foreground" : "tabular-nums text-sm text-card-foreground"}>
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
  return (
    <View class="flex-row flex-wrap items-center justify-between gap-2 pt-3">
      <Caption class="tabular-nums">
        {(() => {
          const total = props.ws.rows().length;
          const start = Math.min(props.ws.page() * PAGE_SIZE + 1, total);
          const end = Math.min((props.ws.page() + 1) * PAGE_SIZE, total);
          return t("analytics.table.showing", { start, end, total: thousands(total) });
        })()}
      </Caption>
      <PaginationOf testID="analytics-pager" page={() => props.ws.page() + 1} totalPages={props.ws.pages()} onSelect={(page) => props.ws.page.set(page - 1)} />
    </View>
  );
}

const STEPS: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -PAGE_SIZE, PageDown: PAGE_SIZE, Home: -1e9, End: 1e9 };

function DensitySwitch(props: { ws: Workspace }): JSX.Element {
  return (
    <Segmented
      testID="analytics-density"
      options={[
        { value: "compact", label: t("analytics.table.compact") },
        { value: "comfortable", label: t("analytics.table.comfortable") },
      ]}
      selected={props.ws.density}
      onSelect={(density) => props.ws.density.set(density as Density)}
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
    <View class="flex-col gap-3">
      <View class="flex-row items-center justify-between">
        <SectionTitle role="header">{t("analytics.table.title")}</SectionTitle>
        <View class="flex-row items-center gap-3">
          <Caption>{ws.copied() === null ? "" : t("analytics.table.copied", { n: ws.copied() ?? 0 })}</Caption>
          <DensitySwitch ws={ws} />
        </View>
      </View>
      <Card class="gap-0" onLayout={(e) => wide.set(e.bounds.size.width >= design.layout.wideContent)}>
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
    </View>
  );
}

export function TableSkeleton(): JSX.Element {
  return (
    <Card>
      <Skeleton class="w-24 h-4" />
      {Array.from({ length: PAGE_SIZE }, () => (
        <SkeletonOf height={design.height.dense} />
      ))}
    </Card>
  );
}
