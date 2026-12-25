import { signal, View } from "nsh";
import type { Accessor, JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button, IconSvgButton } from "../../ui/Button";
import { CHEVRON_LEFT, CHEVRON_RIGHT } from "../../ui/Icons";
import { Card } from "../../ui/Layout";
import { Segmented } from "../../ui/Segmented";
import { Caption, Muted } from "../../ui/Text";
import { addWidget, defaultBoard, missing, moveBy, removeWidget, resizeWidget, sizeOf, slugOf, titleKey, WIDGET_SIZES, type WidgetKind, type WidgetSize } from "./catalog";
import { ClockWidget } from "./clock";
import { BatteryWidget, CalendarWidget, MetricWidget, WeatherWidget } from "./widgets";
import type { SystemModel } from "./state";

interface EditBarProps {
  sys: SystemModel;
  kind: WidgetKind;
  size: Accessor<WidgetSize>;
}

function EditBar(props: EditBarProps): JSX.Element {
  const widget = () => t(titleKey(props.kind));
  const placed = () => props.sys.board().widgets;
  const at = () => placed().findIndex((w) => w.kind === props.kind);
  return (
    <View class="flex-row flex-wrap items-center gap-1">
      <IconSvgButton
        svg={CHEVRON_LEFT}
        name={t("system.board.move_earlier", { widget: widget() })}
        disabled={at() <= 0}
        onPress={() => props.sys.editBoard((b) => moveBy(b, props.kind, -1))}
      />
      <IconSvgButton
        svg={CHEVRON_RIGHT}
        name={t("system.board.move_later", { widget: widget() })}
        disabled={at() === placed().length - 1}
        onPress={() => props.sys.editBoard((b) => moveBy(b, props.kind, 1))}
      />
      <View class="w-1" />
      <Segmented
        testID={`system-size-${slugOf(props.kind)}`}
        accessibilityLabel={t("system.board.size", { widget: widget() })}
        options={WIDGET_SIZES.map((size) => ({ value: size, label: size }))}
        selected={props.size}
        onSelect={(size) => props.sys.editBoard((b) => resizeWidget(b, props.kind, size as WidgetSize))}
      />
      <View class="flex-1" />
      <Button variant="ghost" size="small" name={t("system.board.remove_widget", { widget: widget() })} onPress={() => props.sys.editBoard((b) => removeWidget(b, props.kind))}>
        {t("system.board.remove")}
      </Button>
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
  return size === "S" ? 164 : size === "M" ? 260 : "100%";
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
    <Card testID={`system-widget-${slugOf(props.kind)}`} style={{ flexGrow: 1, flexBasis: widthOf(size()), maxWidth: "100%", minHeight: heightOf(size()) }}>
      <Caption>{t(titleKey(props.kind))}</Caption>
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
        <Button variant="outline" size="small" name={editing() ? t("system.board.done") : t("system.board.edit")} onPress={() => editing.set(!editing())}>
          {editing() ? t("system.board.done") : t("system.board.edit")}
        </Button>
        <Button variant="ghost" size="small" onPress={() => props.sys.editBoard(() => defaultBoard())}>
          {t("system.board.reset")}
        </Button>
        <View class="flex-1" />
        <Caption testID="system-widget-count" class="tabular-nums">
          {t("system.board.count", { n: props.sys.board().widgets.length })}
        </Caption>
      </View>
      <View class="flex-row flex-wrap items-center gap-2">
        <Muted>{addable().length === 0 ? t("system.board.all_added") : t("system.board.add")}</Muted>
        {addable().map((kind) => (
          <Button variant="outline" size="small" name={t("system.board.add_widget", { widget: t(titleKey(kind)) })} onPress={() => props.sys.editBoard((b) => addWidget(b, kind))}>
            {t(titleKey(kind))}
          </Button>
        ))}
      </View>
      <View class="flex-row flex-wrap gap-3">
        {props.sys.board().widgets.map((placed) => (
          <WidgetCard sys={props.sys} kind={placed.kind} editing={editing} />
        ))}
      </View>
      <Caption testID="system-widget-order">
        {`${t("system.board.order")} ${props.sys.board().widgets.map((w) => `${t(titleKey(w.kind))} ${w.size}`).join(", ")}`}
      </Caption>
    </View>
  );
}
