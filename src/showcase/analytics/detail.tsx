import { Scroll, View, token, windowSize } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Bar, Plot } from "nsh/base/plot";
import { GroupRow } from "../../ui/GroupCard";
import { SheetOf } from "../../ui/Sheet";
import { Body, Muted } from "../../ui/Text";
import * as design from "../../ui/Design";
import { withAlpha } from "../../ui/Tokens";
import { cents, channelName, dateOf, longDate, niceCeiling, orders, regionName, type Order } from "./model";
import type { Workspace } from "./state";
import { StatusBadge } from "./table";

const HISTORY = 12;
const HEIGHT_SHARE = 0.75;

interface Bucket {
  readonly others: number;
  readonly this: number;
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
      <Muted>{t("analytics.detail.history", { customer: props.order.customer, count: past().length })}</Muted>
      <Plot<Bucket>
        data={rows()}
        xScale={{ type: "band", domain: past().map((_, at) => String(at)), paddingInner: 0.3, paddingOuter: 0.1 }}
        yScale={{ type: "linear", domain: [0, top()] }}
        accessibilityLabel="Customer order history"
        class="w-full"
        style={{ height: design.height.editor }}
      >
        <Bar value="others" stack="history" style={{ fill: withAlpha(token("muted-foreground"), design.alpha.third) }} />
        <Bar value="this" stack="history" style={{ fill: token("primary") }} />
      </Plot>
    </View>
  );
}

function Details(props: { order: Order }): JSX.Element {
  return (
    <Scroll style={{ maxHeight: windowSize().height * HEIGHT_SHARE }}>
      <View class="flex-row flex-wrap gap-4">
        <View class="grow basis-[220px] flex-col">
          <GroupRow first label={t("analytics.column.customer")} control={<Body>{props.order.customer}</Body>} />
          <GroupRow label={t("analytics.column.date")} control={<Body>{longDate(dateOf(props.order))}</Body>} />
          <GroupRow label={t("analytics.column.region")} control={<Body>{regionName(props.order)}</Body>} />
          <GroupRow label={t("analytics.column.channel")} control={<Body>{channelName(props.order)}</Body>} />
          <GroupRow label={t("analytics.column.amount")} control={<Body>{cents(props.order.cents)}</Body>} />
        </View>
        <View class="grow basis-[220px] flex-col">
          <HistoryChart order={props.order} />
        </View>
      </View>
    </Scroll>
  );
}

export function DetailSheet(props: { ws: Workspace }): JSX.Element {
  const order = () => {
    const id = props.ws.selected();
    return id === null ? undefined : props.ws.orderOf(id);
  };
  const title = () => {
    const row = order();
    return row === undefined ? t("analytics.detail.none") : t("analytics.detail.title", { id: row.id });
  };
  const shown = (part: (row: Order) => JSX.Element) => {
    const row = order();
    return row === undefined ? null : part(row);
  };
  return (
    <SheetOf open={props.ws.sheetOpen} title={title()} badge={shown((row) => <StatusBadge status={row.status} />)}>
      {shown((row) => <Details order={row} />)}
    </SheetOf>
  );
}
