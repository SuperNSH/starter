import { Canvas, Image, Text, token, View } from "nsh";
import type { Accessor, CanvasRenderingContext2D, JSX } from "nsh";
import { Area, Grid, Line, Plot } from "nsh/base/plot";
import { t } from "nsh/i18n";
import type { TranslationKey } from "nsh/i18n";
import { ARROW_DOWN, ARROW_UP, svgUri } from "../../ui/Icons";
import { withAlpha } from "../../ui/Tokens";
import { classes } from "../../ui/Style";
import { CapabilityBadge } from "./badge";
import { batteryLine, SIMULATED, SUPPORTED, type Capability } from "./source";
import type { SystemModel } from "./state";
import type { WidgetSize } from "./catalog";
import { latest, rate, type Metrics } from "./metrics";
import * as design from "../../ui/Design";

const TAU = Math.PI * 2;
const HOUR_MS = 3_600_000;

function Caption(props: { children: string }): JSX.Element {
  return <Text class="text-xs text-muted-foreground">{props.children}</Text>;
}

function drawRing(cx: CanvasRenderingContext2D, side: number, level: number): void {
  const c = side / 2;
  const r = Math.max(0, side / 2 - 8);
  const start = -TAU / 4;
  cx.clearRect(0, 0, side, side);
  cx.strokeStyle = token("muted");
  cx.lineWidth = 8;
  cx.beginPath();
  cx.arc(c, c, r, 0, TAU);
  cx.stroke();
  cx.strokeStyle = level < 0.2 ? token("warning") : token("success");
  cx.lineCap = "round";
  cx.beginPath();
  cx.arc(c, c, r, start, start + TAU * Math.min(1, Math.max(0, level)));
  cx.stroke();
  cx.fillStyle = token("foreground");
  cx.font = "600 18px system-ui";
  cx.textAlign = "center";
  cx.textBaseline = "middle";
  cx.fillText(`${Math.round(level * 100)}%`, c, c);
}

export interface BatteryWidgetProps {
  sys: SystemModel;
  size: Accessor<WidgetSize>;
}

export function BatteryWidget(props: BatteryWidgetProps): JSX.Element {
  const side = (): number => (props.size() === "L" ? 140 : 96);
  const caption = (): string => {
    if (props.sys.state().charging) return t("system.battery.on_power");
    const minutes = Math.round(props.sys.state().battery / 0.2 / 60);
    return t("system.battery.left", { minutes: String(minutes) });
  };
  return (
    <View class="flex-1 flex-row items-center justify-center gap-4">
      <Canvas
        style={{ width: side(), height: side() }}
        accessibilityLabel={`Battery ${batteryLine(props.sys.state())}`}
        draw={(cx) => drawRing(cx, side(), props.sys.state().battery / 100)}
      />
      <View class="flex-col gap-1">
        <Text testID="system-widget-battery" class="text-sm font-medium tabular-nums text-foreground">
          {batteryLine(props.sys.state())}
        </Text>
        {props.size() !== "S" ? <Caption>{caption()}</Caption> : null}
      </View>
    </View>
  );
}

export type Meter = "cpu" | "memory" | "network";

const METER = {
  cpu: { tint: "chart-1", id: "system-widget-cpu", source: "system-widget-cpu-source", label: "CPU load, last 40 seconds" },
  memory: { tint: "chart-2", id: "system-widget-memory", source: "system-widget-memory-source", label: "Memory in use, last 40 seconds" },
  network: { tint: "chart-3", id: "system-widget-network", source: "system-widget-network-source", label: "Network traffic, last 40 seconds" },
} as const;

export interface MetricRow {
  readonly v: number;
  readonly up?: number;
}

export function rowsOf(m: Metrics, meter: Meter): MetricRow[] {
  if (meter === "network") return m.down.map((v, i) => ({ v, up: m.up[i] ?? 0 }));
  return (meter === "cpu" ? m.cpu : m.memory).map((v) => ({ v }));
}

function chartHeight(size: WidgetSize): number {
  return size === "S" ? 44 : size === "M" ? 72 : 150;
}

export interface MetricWidgetProps {
  sys: SystemModel;
  meter: Meter;
  size: Accessor<WidgetSize>;
}

export function MetricWidget(props: MetricWidgetProps): JSX.Element {
  const meta = METER[props.meter];
  const top = (): number => (props.meter === "network" ? Math.max(500, ...props.sys.metrics().down) : 100);
  const value = (): string => {
    const m = props.sys.metrics();
    if (props.meter === "cpu") return `${Math.round(latest(m.cpu))}%`;
    if (props.meter === "memory") return `${Math.round(latest(m.memory))}%`;
    return rate(latest(m.down));
  };
  const capability = (): Capability => (props.sys.metrics().live ? SUPPORTED : SIMULATED);
  return (
    <View class="flex-1 flex-col justify-between gap-2">
      <View class="flex-row items-start justify-between gap-2">
        {props.meter === "network" ? (
          <View class="flex-row items-center gap-1">
            <Image src={svgUri(ARROW_DOWN)} style={{ width: design.demo.icon.inline, height: design.demo.icon.inline, tintColor: token("foreground") }} />
            <Text testID={meta.id} class="text-sm font-medium tabular-nums text-foreground">
              {value()}
            </Text>
            <Image src={svgUri(ARROW_UP)} style={{ width: design.demo.icon.inline, height: design.demo.icon.inline, tintColor: token("foreground") }} />
            <Text class="text-sm font-medium tabular-nums text-foreground">{rate(latest(props.sys.metrics().up))}</Text>
          </View>
        ) : (
          <Text testID={meta.id} class="text-2xl font-semibold tabular-nums text-foreground">
            {value()}
          </Text>
        )}
        <View testID={meta.source}>
          <CapabilityBadge capability={capability()} />
        </View>
      </View>
      <Plot<MetricRow>
        data={rowsOf(props.sys.metrics(), props.meter)}
        y="v"
        yScale={{ type: "linear", domain: [0, top()] }}
        accessibilityLabel={meta.label}
        class="w-full"
        style={{ height: chartHeight(props.size()) }}
      >
        {props.size() === "L" ? <Grid y={[0, 50, 100]} /> : null}
        <Area curve="natural" style={{ fill: withAlpha(token(meta.tint), design.demo.areaFill.strong) }} />
        <Line curve="natural" style={{ stroke: token(meta.tint) }} />
        {props.meter === "network" ? <Line y="up" curve="natural" style={{ stroke: token("chart-4") }} /> : null}
      </Plot>
    </View>
  );
}

type SkyKey = "system.weather.clear" | "system.weather.partly_cloudy" | "system.weather.light_rain" | "system.weather.clear_night";

function skyOf(hour: number): SkyKey {
  if (hour >= 6 && hour <= 10) return "system.weather.clear";
  if (hour >= 11 && hour <= 16) return "system.weather.partly_cloudy";
  if (hour >= 17 && hour <= 20) return "system.weather.light_rain";
  return "system.weather.clear_night";
}

function hourOf(ms: number): number {
  return ((((ms / HOUR_MS) % 24) + 24) % 24);
}

export function weatherAt(ms: number): { readonly temp: number; readonly sky: SkyKey } {
  const hour = hourOf(ms);
  return { temp: Math.round(15 + 6 * Math.sin(((hour - 9) / 24) * TAU)), sky: skyOf(Math.floor(hour)) };
}

export interface WeatherWidgetProps {
  sys: SystemModel;
  size: Accessor<WidgetSize>;
}

export function WeatherWidget(props: WeatherWidgetProps): JSX.Element {
  const hours = (): number => (props.size() === "L" ? 6 : 4);
  const now = (): WeatherNow => weatherAt(props.sys.now());
  return (
    <View class="flex-1 flex-col gap-2">
      <Text testID="system-widget-weather" class="text-2xl font-semibold tabular-nums text-foreground">
        {`${now().temp}°`}
      </Text>
      <Caption>{t("system.weather.forecast", { sky: t(now().sky) })}</Caption>
      {props.size() !== "S" ? (
        <View class="flex-row gap-3">
          {[1, 2, 3, 4, 5, 6].map((ahead) => (ahead <= hours() ? <HourForecast now={props.sys.now} ahead={ahead} /> : null))}
        </View>
      ) : null}
    </View>
  );
}

type WeatherNow = ReturnType<typeof weatherAt>;

function HourForecast(props: { now: Accessor<number>; ahead: number }): JSX.Element {
  const at = (): number => props.now() + props.ahead * HOUR_MS;
  const hour = (): string => String(Math.floor(hourOf(at()))).padStart(2, "0");
  return (
    <View class="flex-col items-center">
      <Caption>{t("system.weather.hour", { h: hour() })}</Caption>
      <Text class="text-sm tabular-nums text-foreground">{`${weatherAt(at()).temp}°`}</Text>
    </View>
  );
}

const MONTHS_KEY = "system.calendar.months" as const;
const WEEKDAYS_KEY = "system.calendar.weekdays" as const;

export function monthGrid(ms: number): (number | null)[][] {
  const date = new Date(ms);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const cells: (number | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

function nth(list: string, index: number): string {
  return list.split(",")[index]?.trim() ?? "?";
}

export interface CalendarWidgetProps {
  sys: SystemModel;
  size: Accessor<WidgetSize>;
}

export function CalendarWidget(props: CalendarWidgetProps): JSX.Element {
  const date = (): Date => new Date(props.sys.now());
  const monthName = (): string => nth(t(MONTHS_KEY), date().getUTCMonth());
  const dateLine = (): string =>
    t("system.calendar.date", { month: monthName(), day: date().getUTCDate(), year: date().getUTCFullYear() });
  return (
    <View class="flex-1 flex-col gap-2">
      <Text testID="system-widget-calendar" class="text-sm font-medium text-foreground">{dateLine()}</Text>
      {props.size() === "S" ? (
        <Text testID="system-calendar-day" class="text-2xl font-semibold tabular-nums text-foreground">
          {String(date().getUTCDate())}
        </Text>
      ) : (
        <CalendarGrid sys={props.sys} />
      )}
    </View>
  );
}

function CalendarGrid(props: { sys: SystemModel }): JSX.Element {
  const weeks = (): (number | null)[][] => monthGrid(props.sys.now());
  const today = (): number => new Date(props.sys.now()).getUTCDate();
  return (
    <View class="flex-col gap-0.5">
      <View class="flex-row">
        {[0, 1, 2, 3, 4, 5, 6].map((d) => (
          <View class="w-7 items-center">
            <Caption>{nth(t(WEEKDAYS_KEY), d)}</Caption>
          </View>
        ))}
      </View>
      {weeks().map((week) => (
        <View class="flex-row">
          {week.map((day) => (
            <View class={classes("w-7 h-7 items-center justify-center rounded-full", day !== null && day === today() ? "bg-primary" : "")}>
              <Text class={classes("text-xs tabular-nums", day === today() ? "text-primary-foreground" : "text-foreground")}>
                {day === null ? "" : String(day)}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
