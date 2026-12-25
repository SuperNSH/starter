import { View, computed, signal, token } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Area, Bar, Grid, Line, Plot, PlotAxis } from "nsh/base/plot";
import { Caption as Hint } from "../../ui/Text";
import { withAlpha } from "../../ui/Tokens";
import { Caption, Controls, Demo, ToolButton, roundAway, seriesColor } from "./parts";
import * as design from "../../ui/Design";

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const DAY_KEYS = [
  "canvas.charts.day.mon",
  "canvas.charts.day.tue",
  "canvas.charts.day.wed",
  "canvas.charts.day.thu",
  "canvas.charts.day.fri",
  "canvas.charts.day.sat",
  "canvas.charts.day.sun",
] as const;

const BAND = {
  type: "band" as const,
  domain: DAYS,
  paddingInner: 0.3,
  paddingOuter: 0.15,
  groupPadding: 0.1,
};

export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1) >>> 0;
    mixed = (mixed ^ (mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61))) >>> 0;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function sessions(seed: number): number[] {
  const rand = seeded(seed);
  return DAYS.map((_, day) => roundAway(900 + 1900 * rand() * (day >= 5 ? 0.45 : 1)));
}

export function orders(seed: number): { web: number[]; store: number[] } {
  const rand = seeded(seed + 11);
  const web = DAYS.map(() => roundAway(120 + 340 * rand()));
  const store = DAYS.map(() => roundAway(60 + 260 * rand()));
  return { web, store };
}

interface SessionRow {
  sessions: number;
}

interface OrderRow {
  web: number;
  store: number;
}

const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0);

function Legend(props: { entries: { tint: number; label: "canvas.charts.sessions" | "canvas.charts.web" | "canvas.charts.store" }[] }): JSX.Element {
  return (
    <View class="flex-row flex-wrap gap-3">
      {props.entries.map((entry) => (
        <View class="flex-row items-center gap-1">
          <View class="h-2 w-2 rounded-full" style={{ backgroundColor: seriesColor(entry.tint) }} />
          <Hint>{t(entry.label)}</Hint>
        </View>
      ))}
    </View>
  );
}

export function Charts(): JSX.Element {
  const seed = signal(7);
  const lineRows = computed<SessionRow[]>(() => sessions(seed()).map((value) => ({ sessions: value })));
  const barRows = computed<OrderRow[]>(() => {
    const o = orders(seed());
    return DAYS.map((_, i) => ({ web: o.web[i] ?? 0, store: o.store[i] ?? 0 }));
  });
  const lineTotal = (): string => t("canvas.charts.sessions_total", { batch: seed(), total: sum(sessions(seed())) });
  const barTotal = (): string => t("canvas.charts.orders_total", { batch: seed(), total: sum(orders(seed()).store) });
  return (
    <Demo title={t("canvas.charts.title")}>
      <View class="gap-2">
        <Plot<SessionRow>
          data={lineRows()}
          y="sessions"
          accessibilityLabel="Sessions per day"
          class="w-full"
          style={{ height: design.showcase.chart }}
        >
          <Grid y={[0, 1500, 3000]} class="stroke-border" />
          <Area curve="natural" style={{ fill: withAlpha(token("chart-1"), design.alpha.tint) }} />
          <Line curve="natural" style={{ stroke: token("chart-1"), strokeWidth: 2 }} />
        </Plot>
        <Controls>
          <Legend entries={[{ tint: 0, label: "canvas.charts.sessions" }]} />
          <Caption testID="line-total" text={lineTotal} />
        </Controls>
      </View>
      <View class="gap-2">
        <Plot<OrderRow>
          data={barRows()}
          xScale={BAND}
          yScale={{ type: "linear", domain: [0, 500] }}
          accessibilityLabel="Orders per day and channel"
          class="w-full mb-6"
          style={{ height: design.showcase.chart }}
        >
          <Grid y={[0, 250, 500]} class="stroke-border" />
          <PlotAxis placement="bottom" labelClass="pt-1 text-xs text-muted-foreground" format={(value) => t(DAY_KEYS[value] ?? DAY_KEYS[0])} />
          <Bar value="web" style={{ fill: token("chart-2") }} cornerRadii={3} />
          <Bar value="store" style={{ fill: token("chart-3") }} cornerRadii={3} />
        </Plot>
        <Controls>
          <Legend
            entries={[
              { tint: 1, label: "canvas.charts.web" },
              { tint: 2, label: "canvas.charts.store" },
            ]}
          />
          <Caption testID="bar-total" text={barTotal} />
        </Controls>
      </View>
      <View class="flex-row">
        <ToolButton label={() => t("canvas.charts.new_data")} onPress={() => seed.set(seed() + 1)} />
      </View>
    </Demo>
  );
}
