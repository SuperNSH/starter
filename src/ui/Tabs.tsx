import { Toggle, ToggleGroup, Toolbar, ToolbarGroup, ToolbarSeparator } from "nsh/base";
import type { ToggleProps } from "nsh/base";
import { split, Text, token, View } from "nsh";
import type { Accessor, JSX, Signal, ViewProps, ViewStyle } from "nsh";
import { useLook } from "./Glass";
import { glassSurface, SOLID_RADIUS } from "./GlassButton";
import { GlassTrack } from "./Segmented";
import type { TrackVariant } from "./Segmented";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";

const CAPSULE = 999;

function focus(offset: number): ViewStyle {
  return { outlineWidth: 2, outlineOffset: offset, outlineColor: token("ring") };
}

export interface TabBarProps extends ViewProps {
  selected: Accessor<number>;
  labels: string[];
  onSelect: (index: number) => void;
  variant?: TrackVariant;
}

const TAB_BAR_OWN = ["selected", "labels", "onSelect", "variant", "children"] as const;

export function TabBar(props: TabBarProps): JSX.Element {
  const [own, rest] = split(props, TAB_BAR_OWN);
  return <GlassTrack {...rest} entries={own.labels.map((label) => ({ label }))} selected={own.selected} onSelect={own.onSelect} variant={own.variant} size="tab" />;
}

export interface ToggleControlProps extends Omit<ToggleProps, "pressed" | "onChange" | "children"> {
  pressed: Accessor<boolean>;
  onChange?: (next: boolean) => void;
  children?: JSX.Element;
}

const TOGGLE_OWN = ["pressed", "onChange", "children"] as const;

export function ToggleControl(props: ToggleControlProps): JSX.Element {
  const [own, rest] = split(props, TOGGLE_OWN);
  const look = useLook();
  return (
    <Toggle
      {...rest}
      pressed={own.pressed()}
      onChange={(e) => {
        if (own.onChange) own.onChange(e.pressed);
        else if ("set" in own.pressed) (own.pressed as Signal<boolean>).set(e.pressed);
      }}
      class={classes(
        "px-2 py-1.5 text-foreground transition-colors hover:bg-accent active:opacity-80 disabled:opacity-50",
        rest.class,
      )}
      style={[
        { borderRadius: look() === "glass" ? CAPSULE : SOLID_RADIUS },
        own.pressed() ? { backgroundColor: look() === "glass" ? withAlpha(token("foreground"), 0.16) : token("background") } : {},
        rest.style,
      ]}
      focusVisibleStyle={focus(2)}
    >
      {typeof own.children === "string" ? <Text class="text-sm">{own.children}</Text> : <View class="flex-row items-center justify-center">{own.children}</View>}
    </Toggle>
  );
}

export function ToggleBar(props: ViewProps): JSX.Element {
  const [own, rest] = split(props, ["children"] as const);
  const look = useLook();
  return (
    <ToggleGroup
      {...rest}
      class={classes("flex-row gap-1 self-start p-1", rest.class)}
      style={[
        look() === "glass" ? { ...glassSurface(true, "regular", null), borderRadius: CAPSULE } : { backgroundColor: token("muted"), borderRadius: SOLID_RADIUS + 2 },
        rest.style,
      ]}
    >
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
