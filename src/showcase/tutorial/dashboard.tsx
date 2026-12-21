import { Text, View, signal, token } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { SwitchRow } from "../../ui/Controls";
import { Card, Section } from "../../ui/Layout";
import { TextField } from "../../ui/Field";
import { TableOf } from "../../ui/Table";
import { TabBar } from "../../ui/Tabs";
import { notify } from "../../ui/Toast";
import { Body, Muted, SectionTitle } from "../../ui/Text";
import { down, up } from "../../ui/Tokens";
import { TARGETS } from "./tour";
import { refs, start, measure } from "./state";

const SCALES = [1, 4.1, 12.6];
const DAYS = [42, 55, 38, 61, 72, 49, 66];
const CHART_HEIGHT = 140;

const ORDERS: [string, string, string, boolean][] = [
  ["#1042", "Ada Lovelace", "$420.00", true],
  ["#1041", "Grace Hopper", "$88.50", true],
  ["#1040", "Alan Turing", "$1,204.10", false],
  ["#1039", "Edsger Dijkstra", "$64.00", true],
  ["#1038", "Barbara Liskov", "$310.75", true],
  ["#1037", "Donald Knuth", "$999.99", false],
];

export function matching(query: string, onlyActive: boolean): string[][] {
  const needle = query.trim().toLowerCase();
  return ORDERS.filter(([id, who, , active]) => (active || !onlyActive) && (id.includes(needle) || who.toLowerCase().includes(needle))).map(
    ([id, who, total]) => [id, who, total],
  );
}

export function Dashboard(): JSX.Element {
  const query = signal("");
  const range = signal(0);
  const active = signal(true);
  const scale = () => SCALES[range()];
  return (
    <View class="gap-6">
      <Target index={0}>
        <TextField value={query()} onChange={query.set} placeholder={t("tutorial.search")} />
      </Target>
      <Target index={1}>
        <TabBar selected={range} labels={[t("tutorial.range.7d"), t("tutorial.range.30d"), t("tutorial.range.90d")]} onSelect={range.set} />
      </Target>
      <Target index={2}>
        <View class="flex-row flex-wrap gap-3">
          <Metric label="tutorial.metric.revenue" value={`$${(38.3 * scale()).toFixed(1)}k`} change="+12%" />
          <Metric label="tutorial.metric.users" value={String(Math.trunc(1284 * Math.sqrt(scale())))} change="+4%" />
          <Metric label="tutorial.metric.churn" value="2.1%" change="-0.3 pt" fallIsGood />
        </View>
      </Target>
      <Target index={3}>
        <Chart range={range} />
      </Target>
      <Target index={4}>
        <View class="flex-row flex-wrap items-center justify-between gap-3">
          <SwitchRow label={t("tutorial.only_active")} checked={active} onChange={active.set} />
          <Button variant="outline" name="Export the dashboard" onPress={() => notify(t("tutorial.exported"))}>
            {t("tutorial.export")}
          </Button>
        </View>
      </Target>
      <Section title={t("tutorial.orders")}>
        <TableOf header={[t("tutorial.table.order"), t("tutorial.table.customer"), t("tutorial.table.total")]} rows={matching(query(), active())} />
      </Section>
      <Target index={5}>
        <View class="flex-row flex-wrap items-center gap-3">
          <Button variant="secondary" onPress={start}>
            {t("tutorial.restart")}
          </Button>
          <Muted>{t("tutorial.restart_note")}</Muted>
        </View>
      </Target>
    </View>
  );
}

function Target(props: { index: number; children: JSX.Element }): JSX.Element {
  return (
    <View
      testID={TARGETS[props.index]}
      ref={(node) => {
        refs.targets[props.index] = node;
      }}
      onLayout={() => measure()}
    >
      {props.children}
    </View>
  );
}

function Metric(props: { label: Parameters<typeof t>[0]; value: string; change: string; fallIsGood?: boolean }): JSX.Element {
  const good = () => props.change.startsWith("-") === (props.fallIsGood ?? false);
  return (
    <Card class="min-w-[150px] flex-1 gap-1">
      <Muted>{t(props.label)}</Muted>
      <Body class="text-xl font-semibold tabular-nums">{props.value}</Body>
      <Text class="text-xs" style={{ color: good() ? up() : down() }}>{props.change}</Text>
    </Card>
  );
}

function Chart(props: { range: () => number }): JSX.Element {
  return (
    <Card class="gap-3">
      <SectionTitle>{t("tutorial.chart")}</SectionTitle>
      <View accessibilityLabel="Daily revenue bar chart" class="flex-row items-end gap-2" style={{ height: CHART_HEIGHT }}>
        {DAYS.map((value, day) => (
          <View
            class="flex-1 rounded-t"
            style={{
              height: ((value + ((day + props.range() * 3) % 7) * 4) / 90) * CHART_HEIGHT,
              backgroundColor: token("chart-1"),
            }}
          />
        ))}
      </View>
    </Card>
  );
}
