import { View, signal, token } from "nsh";
import type { JSX, ViewProps } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { SwitchRow } from "../../ui/Controls";
import { Columns, Stack } from "../../ui/Columns";
import * as design from "../../ui/Design";
import { Card, Section } from "../../ui/Layout";
import { SearchField } from "../../ui/Field";
import { Segmented } from "../../ui/Segmented";
import { EmptyState } from "../../ui/States";
import { TableOf } from "../../ui/Table";
import { notify } from "../../ui/Toast";
import { Label, Muted, Title } from "../../ui/Text";
import { down, up } from "../../ui/Tokens";
import { TARGETS } from "./tour";
import { refs, start, measure } from "./state";

const RANGES = [
  { value: "7d", label: "tutorial.range.7d", scale: 1, revenue: "+12%", users: "+4%", churn: "2.1%", churnChange: "-0.3 pt" },
  { value: "30d", label: "tutorial.range.30d", scale: 4.1, revenue: "+9%", users: "+6%", churn: "2.4%", churnChange: "-0.1 pt" },
  { value: "90d", label: "tutorial.range.90d", scale: 12.6, revenue: "+15%", users: "-2%", churn: "2.9%", churnChange: "+0.2 pt" },
] as const;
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
  const shown = () => RANGES[range()];
  const orders = () => matching(query(), active());
  return (
    <View class="gap-6">
      <View class="flex-row flex-wrap items-center gap-3">
        <Target index={0} style={{ width: design.layout.dialogWidth.small, maxWidth: "100%" }}>
          <SearchField value={query()} onChange={query.set} placeholder={t("tutorial.search")} />
        </Target>
        <Target index={1}>
          <Segmented
            options={RANGES.map(({ value, label }) => ({ value, label: t(label) }))}
            selected={() => shown().value}
            onSelect={(value) => range.set(RANGES.findIndex((option) => option.value === value))}
          />
        </Target>
        <Target index={4}>
          <View class="flex-row flex-wrap items-center gap-6">
            <SwitchRow label={t("tutorial.only_active")} checked={active} onChange={active.set} />
            <Button variant="outline" name="Export the dashboard" onPress={() => notify(t("tutorial.exported"))}>
              {t("tutorial.export")}
            </Button>
          </View>
        </Target>
        <View class="grow flex-row justify-end">
          <Button variant="primary" name="Take the tour" onPress={start}>
            {t("tutorial.take")}
          </Button>
        </View>
      </View>
      <Target index={2}>
        <View class="flex-row flex-wrap gap-3">
          <Metric label="tutorial.metric.revenue" value={`$${(38.3 * shown().scale).toFixed(1)}k`} change={shown().revenue} />
          <Metric label="tutorial.metric.users" value={String(Math.trunc(1284 * Math.sqrt(shown().scale)))} change={shown().users} />
          <Metric label="tutorial.metric.churn" value={shown().churn} change={shown().churnChange} fallIsGood />
        </View>
      </Target>
      <Columns min={360}>
        <Stack testID="tutorial-column-chart">
          <Target index={3}>
            <Chart range={range} />
          </Target>
        </Stack>
        <Stack testID="tutorial-column-orders">
          <Section title={t("tutorial.orders")}>
            <If when={orders().length > 0} else={<Card><EmptyState title={t("tutorial.orders.empty")} /></Card>}>
              <TableOf header={[t("tutorial.table.order"), t("tutorial.table.customer"), t("tutorial.table.total")]} rows={orders()} />
            </If>
          </Section>
        </Stack>
      </Columns>
      <Target index={5} class="self-start">
        <Button variant="secondary" onPress={start}>
          {t("tutorial.restart")}
        </Button>
      </Target>
    </View>
  );
}

function Target(props: { index: number; class?: string; style?: ViewProps["style"]; children: JSX.Element }): JSX.Element {
  return (
    <View
      testID={TARGETS[props.index]}
      class={props.class}
      style={props.style}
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
      <Title class="tabular-nums">{props.value}</Title>
      <Label style={{ color: good() ? up() : down() }}>{props.change}</Label>
    </Card>
  );
}

function Chart(props: { range: () => number }): JSX.Element {
  return (
    <Section title={t("tutorial.chart")}>
      <Card>
        <View accessibilityLabel="Daily revenue bar chart" class="flex-row items-end gap-2" style={{ height: CHART_HEIGHT }}>
          {DAYS.map((value, day) => (
            <View
              class="flex-1 rounded-t-(--radius-chip)"
              style={{
                height: ((value + ((day + props.range() * 3) % 7) * 4) / 90) * CHART_HEIGHT,
                backgroundColor: token("chart-1"),
              }}
            />
          ))}
        </View>
      </Card>
    </Section>
  );
}
