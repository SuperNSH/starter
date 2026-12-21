import { Text, View, token } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Bar, Plot } from "nsh/base/plot";
import { Button } from "../../ui/Button";
import { SectionTitle, Muted, Body } from "../../ui/Text";
import { withAlpha } from "../../ui/Tokens";
import { cents, channelName, dateOf, longDate, niceCeiling, orders, regionName, type Order } from "./model";
import type { Workspace } from "./state";
import { StatusBadge } from "./table";
import { hugOnDesktop } from "../../ui/Style";

const HISTORY = 12;

interface Bucket {
  readonly others: number;
  readonly this: number;
}

function Field(props: { label: "analytics.column.customer" | "analytics.column.date" | "analytics.column.region" | "analytics.column.channel" | "analytics.column.amount"; value: string }): JSX.Element {
  return (
    <View class="flex-row justify-between gap-3 py-2 border-b border-border">
      <Muted class="text-sm">{t(props.label)}</Muted>
      <Body class="text-sm">{props.value}</Body>
    </View>
  );
}

function historyOf(order: Order): Order[] {
  return orders()
    .filter((o) => o.customer === order.customer && o.day >= order.day)
    .slice(0, HISTORY)
    .reverse();
}

function HistoryChart(props: { order: Order }): JSX.Element {
  const past = () => historyOf(props.order);
  const amount = (o: Order) => o.cents / 100;
  const top = () => niceCeiling(Math.max(0, ...past().map(amount)));
  const rows = (): Bucket[] =>
    past().map((o) => ({
      others: o.id === props.order.id ? 0 : amount(o),
      this: o.id === props.order.id ? amount(o) : 0,
    }));
  return (
    <View class="flex-col gap-2">
      <Muted class="text-sm">{t("analytics.detail.history", { customer: props.order.customer, count: past().length })}</Muted>
      <Plot<Bucket>
        data={rows()}
        xScale={{ type: "band", domain: past().map((_, at) => String(at)), paddingInner: 0.3, paddingOuter: 0.1 }}
        yScale={{ type: "linear", domain: [0, top()] }}
        accessibilityLabel="Customer order history"
        class="w-full"
        style={{ height: 120 }}
      >
        <Bar value="others" stack="history" style={{ fill: withAlpha(token("muted-foreground"), 0.35) }} />
        <Bar value="this" stack="history" style={{ fill: token("primary") }} />
      </Plot>
    </View>
  );
}

export function DetailSheet(props: { ws: Workspace }): JSX.Element {
  const order = () => {
    const id = props.ws.selected();
    return id === null ? undefined : props.ws.orderOf(id);
  };
  return (
    <View class="flex-col gap-4">
      {(() => {
        const row = order();
        if (row === undefined) return <Muted class="text-sm">{t("analytics.detail.none")}</Muted>;
        return (
          <View class="flex-col gap-4">
            <View class="flex-row items-center justify-between">
              <SectionTitle>{t("analytics.detail.title", { id: row.id })}</SectionTitle>
              <StatusBadge status={row.status} />
            </View>
            <View class="flex-col">
              <Field label="analytics.column.customer" value={row.customer} />
              <Field label="analytics.column.date" value={longDate(dateOf(row))} />
              <Field label="analytics.column.region" value={regionName(row)} />
              <Field label="analytics.column.channel" value={channelName(row)} />
              <Field label="analytics.column.amount" value={cents(row.cents)} />
            </View>
            <HistoryChart order={row} />
            <Button variant="outline" class={hugOnDesktop()} name="Close details" onPress={() => props.ws.sheetOpen.set(false)}>
              {t("analytics.detail.close")}
            </Button>
          </View>
        );
      })()}
    </View>
  );
}

