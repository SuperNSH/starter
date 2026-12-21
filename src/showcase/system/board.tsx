import { signal, Text, View } from "nsh";
import type { Accessor, JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button, ChoiceButton, IconSvgButton } from "../../ui/Button";
import { CHEVRON_LEFT, CHEVRON_RIGHT } from "../../ui/Icons";
import { Card } from "../../ui/Layout";
import { addWidget, defaultBoard, missing, moveBy, removeWidget, resizeWidget, sizeOf, slugOf, titleKey, titleOf, WIDGET_SIZES, type WidgetKind, type WidgetSize } from "./catalog";
import { ClockWidget } from "./clock";
import { BatteryWidget, CalendarWidget, MetricWidget, WeatherWidget } from "./widgets";
import type { SystemModel } from "./state";

interface ChipProps {
  label: string;
  name: string;
  selected?: boolean;
  onPress: () => void;
}

function Chip(props: ChipProps): JSX.Element {
  return (
    <ChoiceButton name={props.name} selected={props.selected} onPress={props.onPress}>
      {props.label}
    </ChoiceButton>
  );
}

interface EditBarProps {
  sys: SystemModel;
  kind: WidgetKind;
  size: Accessor<WidgetSize>;
}

function EditBar(props: EditBarProps): JSX.Element {
  const title = titleOf(props.kind);
  return (
    <View class="flex-row flex-wrap items-center gap-1">
      <IconSvgButton svg={CHEVRON_LEFT} name={`Move ${title} earlier`} onPress={() => props.sys.editBoard((b) => moveBy(b, props.kind, -1))} />
      <IconSvgButton svg={CHEVRON_RIGHT} name={`Move ${title} later`} onPress={() => props.sys.editBoard((b) => moveBy(b, props.kind, 1))} />
      <View class="w-1" />
      {WIDGET_SIZES.map((size) => (
        <Chip
          label={size}
          name={`${title} size ${size}`}
          selected={props.sys.board().widgets.some((w) => w.kind === props.kind && w.size === size)}
          onPress={() => props.sys.editBoard((b) => resizeWidget(b, props.kind, size))}
        />
      ))}
      <View class="flex-1" />
      <Chip label={t("system.board.remove")} name={`Remove ${title}`} onPress={() => props.sys.editBoard((b) => removeWidget(b, props.kind))} />
    </View>
  );
}

function Body(props: { sys: SystemModel; kind: WidgetKind; size: Accessor<WidgetSize> }): JSX.Element {
  switch (props.kind) {
    case "Clock":
      return <ClockWidget now={props.sys.now} size={props.size} />;
    case "Battery":
      return <BatteryWidget sys={props.sys} size={props.size} />;
    case "Cpu":
      return <MetricWidget sys={props.sys} meter="cpu" size={props.size} />;
    case "Memory":
      return <MetricWidget sys={props.sys} meter="memory" size={props.size} />;
    case "Network":
      return <MetricWidget sys={props.sys} meter="network" size={props.size} />;
    case "Weather":
      return <WeatherWidget sys={props.sys} size={props.size} />;
    case "Calendar":
      return <CalendarWidget sys={props.sys} size={props.size} />;
  }
}

function widthOf(size: WidgetSize): number | "100%" {
  return size === "S" ? 164 : size === "M" ? 340 : "100%";
}

function heightOf(size: WidgetSize): number {
  return size === "L" ? 240 : 168;
}

interface WidgetProps {
  sys: SystemModel;
  kind: WidgetKind;
  editing: Accessor<boolean>;
}

function WidgetCard(props: WidgetProps): JSX.Element {
  const size = (): WidgetSize => sizeOf(props.sys.board(), props.kind);
  return (
    <Card testID={`system-widget-${slugOf(props.kind)}`} style={{ width: widthOf(size()), minHeight: heightOf(size()) }}>
      <Text class="text-xs font-medium text-muted-foreground">{t(titleKey(props.kind))}</Text>
      <Body sys={props.sys} kind={props.kind} size={size} />
      {props.editing() ? <EditBar sys={props.sys} kind={props.kind} size={size} /> : null}
    </Card>
  );
}

export function WidgetBoard(props: { sys: SystemModel }): JSX.Element {
  const editing = signal(false);
  const addable = (): WidgetKind[] => missing(props.sys.board());
  return (
    <View class="flex-col gap-3">
      <View class="flex-row items-center gap-2">
        <ChoiceButton name={editing() ? t("system.board.done") : t("system.board.edit")} selected={editing()} onPress={() => editing.set(!editing())}>
          {editing() ? t("system.board.done") : t("system.board.edit")}
        </ChoiceButton>
        <Button variant="ghost" size="small" onPress={() => props.sys.editBoard(() => defaultBoard())}>
          {t("system.board.reset")}
        </Button>
        <View class="flex-1" />
        <Text testID="system-widget-count" class="text-xs tabular-nums text-muted-foreground">
          {t("system.board.count", { n: props.sys.board().widgets.length })}
        </Text>
      </View>
      <View class="flex-row flex-wrap items-center gap-2">
        <Text class="text-sm text-muted-foreground">
          {addable().length === 0 ? t("system.board.all_added") : t("system.board.add")}
        </Text>
        {addable().map((kind) => (
          <Chip label={t(titleKey(kind))} name={`Add ${titleOf(kind)}`} onPress={() => props.sys.editBoard((b) => addWidget(b, kind))} />
        ))}
      </View>
      <View class="flex-row flex-wrap gap-3">
        {props.sys.board().widgets.map((placed) => (
          <WidgetCard sys={props.sys} kind={placed.kind} editing={editing} />
        ))}
      </View>
      <Text testID="system-widget-order" class="text-xs text-muted-foreground">
        {`${t("system.board.order")} ${props.sys.board().widgets.map((w) => `${t(titleKey(w.kind))} ${w.size}`).join(", ")}`}
      </Text>
    </View>
  );
}
