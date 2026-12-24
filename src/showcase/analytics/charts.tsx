import { Text, View, token } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Area, Bar, Grid, Line, Pie, Plot, PlotAxis } from "nsh/base/plot";
import type { TranslationKey } from "nsh/i18n";
import { Card, Skeleton, SkeletonOf } from "../../ui/Layout";
import { Muted } from "../../ui/Text";
import { withAlpha } from "../../ui/Tokens";
import { CHANNELS, daysOf, dailyRevenue, money, niceCeiling, orders, REGIONS, shortDate, split, today } from "./model";
import type { Workspace } from "./state";
import * as design from "../../ui/Design";

interface Row {
  readonly revenue: number;
}

const TINTS = ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] as const;

const SLICES = ["fill-chart-1", "fill-chart-2", "fill-chart-3", "fill-chart-4", "fill-chart-5"] as const;

function tint(at: number): string {
  return token(TINTS[at % 5]);
}

function topOf(values: readonly number[]): number {
  return niceCeiling(Math.max(0, ...values));
}

function quarters(top: number): number[] {
  return [1, 2, 3, 4].map((q) => (top * q) / 4);
}

function ChartCard(props: { title: TranslationKey; figure: () => string; basis: string; children: JSX.Element }): JSX.Element {
  return (
    <View class={`grow basis-[${props.basis}] min-w-[240px]`}>
      <Card>
        <View class="flex-col gap-1">
          <Muted class="text-sm">{t(props.title)}</Muted>
          <Text class="text-lg font-semibold tabular-nums text-card-foreground">{props.figure()}</Text>
        </View>
        {props.children}
      </Card>
    </View>
  );
}

function RevenueChart(props: { ws: Workspace }): JSX.Element {
  const series = () => dailyRevenue(orders(), props.ws.filter());
  const top = () => topOf(series());
  const caption = () => {
    const days = daysOf(props.ws.range());
    const end = today();
    const start = new Date(end.getTime() - (days - 1) * 86400000);
    return `${shortDate(start)} – ${shortDate(end)}`;
  };
  return (
    <ChartCard title="analytics.chart.revenue" figure={() => money(series().reduce((a, b) => a + b, 0))} basis="420px">
      <View class="flex-col gap-2">
        <Plot<Row>
          data={series().map((revenue) => ({ revenue }))}
          y="revenue"
          yScale={{ type: "linear", domain: [0, top()] }}
          accessibilityLabel="Revenue per day"
          class="w-full"
          style={{ height: 180 }}
        >
          <Grid y={quarters(top())} style={{ stroke: token("border") }} />
          <Area curve="natural" style={{ fill: withAlpha(token("chart-1"), design.demo.areaFill.base) }} />
          <Line curve="natural" style={{ stroke: token("chart-1") }} />
        </Plot>
        <Text class="text-xs tabular-nums text-muted-foreground">{caption()}</Text>
      </View>
    </ChartCard>
  );
}

export function topChannelLabel(values: readonly number[]): string {
  let at = -1;
  values.forEach((v, i) => {
    if (v > 0 && (at === -1 || v >= (values[at] ?? 0))) at = i;
  });
  return at === -1 ? t("analytics.chart.no_paid") : t("analytics.chart.top", { name: CHANNELS[at] });
}

function ChannelChart(props: { ws: Workspace }): JSX.Element {
  const split2 = () => split(orders(), props.ws.filter(), CHANNELS.length, (o) => o.channel);
  const top = () => topOf(split2());
  return (
    <ChartCard title="analytics.chart.by_channel" figure={() => topChannelLabel(split2())} basis="260px">
      <Plot<Row>
        data={split2().map((revenue) => ({ revenue }))}
        y="revenue"
        xScale={{ type: "band", domain: [...CHANNELS], paddingInner: 0.35, paddingOuter: 0.15 }}
        yScale={{ type: "linear", domain: [0, top()] }}
        accessibilityLabel="Revenue per channel"
        class="w-full mb-5"
        style={{ height: design.demo.chart.bar }}
      >
        <Grid y={quarters(top())} style={{ stroke: token("border") }} />
        <PlotAxis placement="bottom" labelClass="pt-1 text-xs text-muted-foreground" />
        <Bar value="revenue" style={{ fill: token("chart-2") }} />
      </Plot>
    </ChartCard>
  );
}

function RegionChart(props: { ws: Workspace }): JSX.Element {
  const split2 = () => split(orders(), props.ws.filter(), REGIONS.length, (o) => o.region);
  const figure = () => {
    const count = split2().filter((v) => v > 0).length;
    return t("analytics.chart.regions", { count });
  };
  const share = (at: number): string => {
    const values = split2();
    const total = values.reduce((a, b) => a + b, 0);
    const part = total > 0 ? (values[at] / total) * 100 : 0;
    return `${REGIONS[at]} ${Math.round(part)}%`;
  };
  return (
    <ChartCard title="analytics.chart.by_region" figure={figure} basis="260px">
      <View class="flex-row items-center gap-4">
        <Plot<Row>
          data={split2().map((revenue) => ({ revenue }))}
          accessibilityLabel="Revenue per region"
          style={{ width: 132, height: 132 }}
        >
          <Pie value="revenue" innerRadius="62%" padAngle={0.02} cornerRadius={2} sliceClass={(_, at) => SLICES[at % 5]} />
        </Plot>
        <View class="flex-1 min-w-0 flex-col gap-2">
          {REGIONS.map((_, at) => (
            <View class="flex-row items-center gap-2">
              <View class="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: tint(at) }} />
              <Text class="flex-1 min-w-0 text-xs tabular-nums text-muted-foreground">{share(at)}</Text>
            </View>
          ))}
        </View>
      </View>
    </ChartCard>
  );
}

export function ChartRow(props: { ws: Workspace }): JSX.Element {
  return (
    <View class="flex-row flex-wrap gap-3">
      <RevenueChart ws={props.ws} />
      <ChannelChart ws={props.ws} />
      <RegionChart ws={props.ws} />
    </View>
  );
}

export function ChartSkeletons(): JSX.Element {
  return (
    <View class="flex-row flex-wrap gap-3">
      {(["420px", "260px", "260px"] as const).map((basis) => (
        <View class={`grow basis-[${basis}] min-w-[240px]`}>
          <Card>
            <Skeleton class="w-30 h-4" />
            <SkeletonOf height={design.demo.chart.bar} />
          </Card>
        </View>
      ))}
    </View>
  );
}
