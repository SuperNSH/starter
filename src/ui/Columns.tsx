import { signal, View, windowSize } from "nsh";
import type { Accessor, JSX } from "nsh";
import { classes } from "./Style";
import { Body, Caption } from "./Text";
import * as design from "./Design";

export function fitColumns(min: number, mode: "auto-fit" | "auto-fill" = "auto-fit"): string {
  return windowSize().width < 2 * min ? "minmax(0, 1fr)" : `repeat(${mode}, minmax(${min}px, 1fr))`;
}

export interface ColumnsProps {
  min?: number;
  testID?: string;
  children?: JSX.Element;
}

export function Columns(props: ColumnsProps): JSX.Element {
  return (
    <View
      testID={props.testID}
      class="w-full"
      style={{ display: "grid", gridTemplateColumns: fitColumns(props.min ?? design.layout.columnMin), gap: design.space.xl, alignItems: "flex-start" }}
    >
      {props.children}
    </View>
  );
}

export interface StackProps {
  class?: string;
  testID?: string;
  children?: JSX.Element;
}

export function Stack(props: StackProps): JSX.Element {
  return (
    <View testID={props.testID} class={classes("w-full min-w-0 flex-col gap-6", props.class)}>
      {props.children}
    </View>
  );
}

export function Lanes(props: { children?: JSX.Element }): JSX.Element {
  return <View class="w-full flex-row flex-wrap items-start gap-6">{props.children}</View>;
}

export function Lane(props: { children?: JSX.Element }): JSX.Element {
  return (
    <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: design.layout.laneMin, minWidth: 0 }}>
      <Columns min={design.layout.laneMin}>{props.children}</Columns>
    </View>
  );
}

export function FieldGrid(props: { children?: JSX.Element }): JSX.Element {
  return (
    <View class="w-full" style={{ display: "grid", gridTemplateColumns: fitColumns(design.layout.fieldMin, "auto-fill"), columnGap: design.space.lg, rowGap: design.space.md, alignItems: "flex-start" }}>
      {props.children}
    </View>
  );
}

export interface ListDetailProps {
  list: (wide: Accessor<boolean>) => JSX.Element;
  detail: () => JSX.Element;
  testID?: string;
}

export function ListDetail(props: ListDetailProps): JSX.Element {
  const width = signal(0);
  const wide = () => width() >= design.layout.splitFrom;
  return (
    <View testID={props.testID} class="flex-1 flex-row" onLayout={(e) => width.set(e.bounds.size.width)}>
      <View
        class={wide() ? "border-r border-border" : "flex-1"}
        style={wide() ? { width: design.layout.listPane } : {}}
      >
        {props.list(wide)}
      </View>
      <If when={wide()}>{() => <View class="flex-1 min-w-0">{props.detail()}</View>}</If>
    </View>
  );
}

export function Facts(props: { min?: number; testID?: string; children?: JSX.Element }): JSX.Element {
  return (
    <View
      testID={props.testID}
      class="w-full"
      style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${props.min ?? design.layout.factMin}px, 1fr))`, columnGap: design.space.lg, rowGap: design.space.lg, alignItems: "flex-start" }}
    >
      {props.children}
    </View>
  );
}

export interface FactProps {
  label: string;
  value: string;
  testID?: string;
}

export function Fact(props: FactProps): JSX.Element {
  return (
    <View class="min-w-0 flex-col gap-1">
      <Caption>{props.label}</Caption>
      <Body testID={props.testID} class="tabular-nums">
        {props.value}
      </Body>
    </View>
  );
}
