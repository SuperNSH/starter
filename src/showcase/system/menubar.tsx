import { Text, token, View } from "nsh";
import type { JSX } from "nsh";
import { Area, Line, Plot } from "nsh/base/plot";
import { t } from "nsh/i18n";
import { System } from "starter-native";
import { Button } from "../../ui/Button";
import { PopoverOf } from "../../ui/Popups";
import { withAlpha } from "../../ui/Tokens";
import { CapabilityBadge } from "./badge";
import { latest, type Metrics } from "./metrics";
import type { SystemModel } from "./state";
import { SIMULATED, SUPPORTED, words } from "./source";
import * as design from "../../ui/Design";

interface Point {
  readonly v: number;
}

function MiniChart(props: { sys: SystemModel; pick: (m: Metrics) => readonly number[]; tint: "chart-1" | "chart-2"; label: string }): JSX.Element {
  return (
    <Plot<Point>
      data={props.pick(props.sys.metrics()).map((v) => ({ v }))}
      y="v"
      yScale={{ type: "linear", domain: [0, 100] }}
      accessibilityLabel={props.label}
      class="w-full"
      style={{ height: 56 }}
    >
      <Area curve="natural" style={{ fill: withAlpha(token(props.tint), design.demo.areaFill.strong) }} />
      <Line curve="natural" style={{ stroke: token(props.tint) }} />
    </Plot>
  );
}

function ChartRow(props: { title: string; id: string; value: () => string; children: JSX.Element }): JSX.Element {
  return (
    <View class="flex-col gap-1">
      <View class="flex-row justify-between">
        <Text class="text-xs text-muted-foreground">{words(props.title)}</Text>
        <Text testID={props.id} class="text-xs tabular-nums text-foreground">{props.value()}</Text>
      </View>
      {props.children}
    </View>
  );
}

function panelNote(sys: SystemModel): string {
  if (sys.metrics().live) return t("system.metrics.live");
  return System.METRICS_SUPPORTED ? t("system.metrics.simulated") : System.metricsWhyNot();
}

function Panel(props: { sys: SystemModel }): JSX.Element {
  return (
    <View style={{ width: 260 }} class="flex-col gap-3">
      <View class="flex-row items-center justify-between">
        <Text class="text-sm font-semibold text-foreground">{t("system.menubar.title")}</Text>
        <View testID="system-menubar-source">
          <CapabilityBadge capability={props.sys.metrics().live ? SUPPORTED : SIMULATED} />
        </View>
      </View>
      <ChartRow title="CPU" id="system-menubar-cpu" value={() => `${Math.round(latest(props.sys.metrics().cpu))}%`}>
        <MiniChart sys={props.sys} pick={(m) => m.cpu} tint="chart-1" label="CPU load" />
      </ChartRow>
      <ChartRow
        title="system.widget.memory"
        id="system-menubar-memory"
        value={() => `${Math.round(latest(props.sys.metrics().memory))}%`}
      >
        <MiniChart sys={props.sys} pick={(m) => m.memory} tint="chart-2" label="Memory in use" />
      </ChartRow>
      <Text class="text-xs text-muted-foreground">{panelNote(props.sys)}</Text>
    </View>
  );
}

export function MenuBarPreview(props: { sys: SystemModel }): JSX.Element {
  return (
    <View class="w-full flex-row items-center gap-3 px-3 bg-muted rounded-(--radius)" style={{ minHeight: 32 }}>
      <Text class="text-xs text-muted-foreground">{t("system.menubar.file")}</Text>
      <Text class="text-xs text-muted-foreground">{t("system.menubar.edit")}</Text>
      <Text class="text-xs text-muted-foreground">{t("system.menubar.view")}</Text>
      <View class="flex-1" />
      <PopoverOf
        trigger={
          <Button variant="ghost" size="small" name="Menu bar CPU" onPress={() => {}}>
            {`CPU ${Math.round(latest(props.sys.metrics().cpu))}%`}
          </Button>
        }
        onOpenChange={() => {}}
      >
        <Panel sys={props.sys} />
      </PopoverOf>
    </View>
  );
}
