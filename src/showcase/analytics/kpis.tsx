import { Image, Text, View, token } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Area, Line, Plot } from "nsh/base/plot";
import { Card, Skeleton, SkeletonOf } from "../../ui/Layout";
import { Muted } from "../../ui/Text";
import { down, up } from "../../ui/Tokens";
import { ARROW_DOWN, ARROW_UP, svgUri } from "../../ui/Icons";
import { withAlpha } from "../../ui/Tokens";
import { deltaText, type Kpi } from "./model";
import type { Workspace } from "./state";
import * as design from "../../ui/Design";

const LABELS: Record<Kpi["key"], TranslationKey> = {
  revenue: "analytics.kpi.revenue",
  orders: "analytics.kpi.orders",
  aov: "analytics.kpi.aov",
  refunds: "analytics.kpi.refunds",
};

interface Point {
  readonly v: number;
}

function Delta(props: { kpi: () => Kpi }): JSX.Element {
  const delta = () => props.kpi().delta;
  const rising = () => {
    const d = delta();
    return d !== null && !deltaText(props.kpi(), d).startsWith("−");
  };
  const color = () => {
    if (delta() === null) return token("muted-foreground");
    return rising() !== props.kpi().lowerIsBetter ? up() : down();
  };
  return (
    <View class="flex-row items-center gap-1">
      {delta() === null ? null : <Image src={svgUri(rising() ? ARROW_UP : ARROW_DOWN)} style={{ width: design.demo.icon.trend, height: design.demo.icon.trend, tintColor: color() }} />}
      <Text class="text-xs font-medium tabular-nums" style={{ color: color() }}>
        {delta() === null ? t("analytics.kpi.no_prior") : deltaText(props.kpi(), delta() ?? 0)}
      </Text>
      <Muted class="text-xs">{t("analytics.kpi.vs_prior")}</Muted>
    </View>
  );
}

function KpiCard(props: { ws: Workspace; at: number }): JSX.Element {
  const kpi = () => props.ws.kpis()[props.at];
  return (
    <View class="grow basis-[200px] min-w-[160px]">
      <Card class="gap-2" testID={`analytics-kpi-${kpi().key}`}>
        <Muted class="text-sm">{t(LABELS[kpi().key])}</Muted>
        <Text class="text-2xl font-semibold tabular-nums text-card-foreground">{kpi().value}</Text>
        <Delta kpi={kpi} />
        <Plot<Point>
          data={kpi().spark.map((v) => ({ v }))}
          y="v"
          accessibilityLabel="Trend"
          class="w-full"
          style={{ height: design.demo.chart.spark }}
        >
          <Area curve="linear" style={{ fill: withAlpha(token("chart-1"), design.demo.areaFill.soft) }} />
          <Line curve="linear" style={{ stroke: token("chart-1") }} />
        </Plot>
      </Card>
    </View>
  );
}

export function KpiGrid(props: { ws: Workspace }): JSX.Element {
  return (
    <View class="flex-row flex-wrap gap-3">
      <KpiCard ws={props.ws} at={0} />
      <KpiCard ws={props.ws} at={1} />
      <KpiCard ws={props.ws} at={2} />
      <KpiCard ws={props.ws} at={3} />
    </View>
  );
}

export function KpiSkeletons(): JSX.Element {
  return (
    <View class="flex-row flex-wrap gap-3">
      {[0, 1, 2, 3].map(() => (
        <View class="grow basis-[200px] min-w-[160px]">
          <Card class="gap-2">
            <Skeleton class="w-20 h-4" />
            <SkeletonOf height={28} class="w-36" />
            <SkeletonOf height={design.demo.chart.spark} />
          </Card>
        </View>
      ))}
    </View>
  );
}
