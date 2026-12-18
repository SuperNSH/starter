import { token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Bar, Grid, Plot, RadialGrid, RadialLine, Rule } from "nsh/base/plot";
import { Card, Section } from "../../../ui/Layout";
import { Label, Muted } from "../../../ui/Text";

const CANDLES: [number, number, number, number][] = [
  [100, 106, 98, 104],
  [104, 108, 101, 102],
  [102, 103, 95, 97],
  [97, 101, 94, 100],
  [100, 111, 99, 109],
  [109, 112, 104, 105],
  [105, 107, 100, 106],
  [106, 115, 105, 113],
  [113, 114, 107, 108],
  [108, 112, 106, 111],
];

const SCORES = [
  { key: "gallery.charts.speed", score: 82 },
  { key: "gallery.charts.design", score: 74 },
  { key: "gallery.charts.docs", score: 61 },
  { key: "gallery.charts.tests", score: 90 },
  { key: "gallery.charts.access", score: 68 },
  { key: "gallery.charts.size", score: 77 },
] as const;

const DEVICES = [
  { id: "desktop", key: "gallery.charts.desktop" },
  { id: "mobile", key: "gallery.charts.mobile" },
  { id: "tablet", key: "gallery.charts.tablet" },
] as const;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
const VISITS: Record<(typeof DEVICES)[number]["id"], number[]> = {
  desktop: [186, 305, 237, 173, 209, 214],
  mobile: [80, 200, 120, 190, 130, 140],
  tablet: [40, 60, 55, 70, 45, 80],
};

interface CandleRow {
  day: string;
  high: number;
  low: number;
  upOpen: number;
  upClose: number;
  downOpen: number;
  downClose: number;
}

export function risingDays(candles: [number, number, number, number][]): number {
  return candles.filter(([open, , , close]) => close >= open).length;
}

function candleRows(): CandleRow[] {
  return CANDLES.map(([open, high, low, close], at) => {
    const up = close >= open;
    return {
      day: String(at + 1),
      high,
      low,
      upOpen: up ? open : 0,
      upClose: up ? close : 0,
      downOpen: up ? 0 : open,
      downClose: up ? 0 : close,
    };
  });
}

function ChartCard(props: { title: string; caption: string; children: JSX.Element }): JSX.Element {
  return (
    <View class="min-w-[240px] flex-1 basis-[280px] grow">
      <Card>
        <Label>{props.title}</Label>
        {props.children}
        <Muted>{props.caption}</Muted>
      </Card>
    </View>
  );
}

function Candlestick(): JSX.Element {
  return (
    <ChartCard
      title={t("gallery.charts.candlestick")}
      caption={t("gallery.charts.rising", { rising: risingDays(CANDLES), days: CANDLES.length })}
    >
      <Plot<CandleRow>
        data={candleRows()}
        x="day"
        xScale={{ type: "band", domain: CANDLES.map((_, at) => String(at + 1)) }}
        yScale={{ type: "linear", domain: [90, 120] }}
        accessibilityLabel="Daily prices"
        style={{ height: 180, width: "100%" }}
      >
        <Grid y={[95, 105, 115]} />
        <Rule value="high" base="low" color={() => String(token("muted-foreground"))} />
        <Bar value="upClose" base="upOpen" color={() => String(token("chart-1"))} />
        <Bar value="downClose" base="downOpen" color={() => String(token("chart-2"))} />
      </Plot>
    </ChartCard>
  );
}

function Radar(): JSX.Element {
  const average = Math.round(SCORES.reduce((sum, row) => sum + row.score, 0) / SCORES.length);
  return (
    <ChartCard title={t("gallery.charts.radar")} caption={t("gallery.charts.scores", { average, best: t("gallery.charts.tests") })}>
      <View class="items-center">
        <Plot
          data={SCORES.map((row) => ({ score: row.score }))}
          y="score"
          yScale={{ type: "linear", domain: [0, 100] }}
          accessibilityLabel="Review scores"
          style={{ width: 180, height: 180 }}
        >
          <RadialGrid rings={[25, 50, 75, 100]} spokes />
          <RadialLine radius="score" closed dot dotStyle={{ backgroundColor: token("chart-1") }} />
        </Plot>
        <View class="flex-row flex-wrap justify-center gap-2">
          {SCORES.map((row) => (
            <Muted>{`${t(row.key)} ${row.score}`}</Muted>
          ))}
        </View>
      </View>
    </ChartCard>
  );
}

function StackedBars(): JSX.Element {
  const totals = MONTHS.map((_, m) => DEVICES.reduce((sum, device) => sum + VISITS[device.id][m], 0));
  const best = totals.indexOf(Math.max(...totals));
  const rows = MONTHS.map((month, m) => ({
    month,
    desktop: VISITS.desktop[m],
    mobile: VISITS.mobile[m],
    tablet: VISITS.tablet[m],
  }));
  return (
    <ChartCard
      title={t("gallery.charts.stacked_bars")}
      caption={t("gallery.charts.leads", { month: MONTHS[best], visits: totals[best] })}
    >
      <View class="gap-2">
        <Plot
          data={rows}
          x="month"
          xScale={{ type: "band", domain: MONTHS }}
          yScale={{ type: "linear", domain: [0, 600] }}
          accessibilityLabel="Visits by device"
          style={{ width: "100%", height: 180 }}
        >
          <Grid y={[150, 300, 450, 600]} />
          {DEVICES.map((device) => (
            <Bar value={device.id} stack="visits" color={() => String(token("chart-1"))} />
          ))}
        </Plot>
        <View class="flex-row gap-3">
          {DEVICES.map((device) => (
            <Muted>{t(device.key)}</Muted>
          ))}
        </View>
      </View>
    </ChartCard>
  );
}

export function ChartsSection(): JSX.Element {
  return (
    <Section title={t("gallery.charts.title")}>
      <View class="flex-row flex-wrap gap-3">
        <Candlestick />
        <Radar />
        <StackedBars />
      </View>
    </Section>
  );
}
