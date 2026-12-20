import { Toggle, ToggleGroup, Toolbar, ToolbarGroup, ToolbarSeparator } from "nsh/base";
import type { ToggleProps } from "nsh/base";
import { split, Text, token } from "nsh";
import type { Accessor, JSX, Signal, ViewProps, ViewStyle } from "nsh";
import { GlassTrack } from "./Segmented";
import { classes } from "./Style";

function focus(offset: number): ViewStyle {
  return { outlineWidth: 2, outlineOffset: offset, outlineColor: token("ring") };
}

export interface TabBarProps extends ViewProps {
  selected: Accessor<number>;
  labels: string[];
  onSelect: (index: number) => void;
}

const TAB_BAR_OWN = ["selected", "labels", "onSelect", "children"] as const;

export function TabBar(props: TabBarProps): JSX.Element {
  const [own, rest] = split(props, TAB_BAR_OWN);
  return <GlassTrack {...rest} entries={own.labels.map((label) => ({ label }))} selected={own.selected} onSelect={own.onSelect} size="tab" />;
}

export interface ToggleControlProps extends Omit<ToggleProps, "pressed" | "onChange" | "children"> {
  pressed: Accessor<boolean>;
  onChange?: (next: boolean) => void;
  children?: JSX.Element;
}

const TOGGLE_OWN = ["pressed", "onChange", "children"] as const;

export function ToggleControl(props: ToggleControlProps): JSX.Element {
  const [own, rest] = split(props, TOGGLE_OWN);
  return (
    <Toggle
      {...rest}
      pressed={own.pressed()}
      onChange={(e) => {
        if (own.onChange) own.onChange(e.pressed);
        else if ("set" in own.pressed) (own.pressed as Signal<boolean>).set(e.pressed);
      }}
      class={classes(
        "rounded-sm px-2 py-1.5 text-foreground transition-colors hover:bg-accent active:opacity-80 disabled:opacity-50 aria-pressed:bg-accent aria-pressed:text-accent-foreground",
        rest.class,
      )}
      focusVisibleStyle={focus(2)}
    >
      <Text class="text-sm">{own.children}</Text>
    </Toggle>
  );
}

export function ToggleBar(props: ViewProps): JSX.Element {
  const [own, rest] = split(props, ["children"] as const);
  return (
    <ToggleGroup {...rest} class={classes("flex-row gap-1 rounded-(--radius) bg-muted p-1", rest.class)}>
      {own.children}
    </ToggleGroup>
  );
}

export function ToolbarBar(props: ViewProps): JSX.Element {
  const [own, rest] = split(props, ["children"] as const);
  return (
    <Toolbar {...rest} class={classes("flex-row items-center gap-1", rest.class)}>
      {own.children}
    </Toolbar>
  );
}

export function ToolbarGroupOf(props: ViewProps): JSX.Element {
  const [own, rest] = split(props, ["children"] as const);
  return (
    <ToolbarGroup {...rest} class={classes("flex-row items-center gap-1", rest.class)}>
      {own.children}
    </ToolbarGroup>
  );
}

export function ToolbarDivider(props: ViewProps): JSX.Element {
  return <ToolbarSeparator {...props} class={classes("self-stretch w-px bg-border", props.class)} />;
}
