import { Toggle, ToggleGroup, Toolbar, ToolbarGroup, ToolbarSeparator } from "nsh/base";
import type { ToggleProps } from "nsh/base";
import { colorScheme, context, split, Text, token, View } from "nsh";
import type { Accessor, JSX, Signal, ViewProps, ViewStyle } from "nsh";
import { useMaterial } from "./Glass";
import type { Material } from "./Glass";
import { controlFrost, glassSurface, selectedPill } from "./GlassButton";
import { GlassTrack } from "./Segmented";
import type { TrackVariant } from "./Segmented";
import * as design from "./Design";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";
import { LiquidGlass } from "./LiquidGlass";

const InBar = context<boolean>(false);

function focus(offset: number): ViewStyle {
  return { outlineWidth: design.focus.width, outlineOffset: offset, outlineColor: token("ring") };
}

export function raisedPill(): ViewStyle {
  return {
    backgroundColor: selectedPill(),
    boxShadow: colorScheme() === "dark" ? undefined : [{ ...design.shadow.indicator, color: withAlpha(token("foreground"), design.alpha.indicatorShadow) }],
  };
}

function pressedSurface(material: Material, inBar: boolean): ViewStyle {
  if (material === "glass") return { backgroundColor: selectedPill() };
  if (inBar) return raisedPill();
  return colorScheme() === "dark" ? { backgroundColor: selectedPill() } : controlFrost(token("muted"), material);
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
  const material = useMaterial();
  const inBar = InBar();
  const barred = (): ViewStyle => (inBar ? { height: design.sized(design.height.toggle) } : {});
  return (
    <Toggle
      {...rest}
      pressed={own.pressed()}
      onChange={(e) => {
        if (own.onChange) own.onChange(e.pressed);
        else if ("set" in own.pressed) (own.pressed as Signal<boolean>).set(e.pressed);
      }}
      class={classes(
        "items-center justify-center px-2 py-1 text-foreground transition-colors hover:bg-accent active:opacity-80 disabled:opacity-50",
        rest.class,
      )}
      style={[
        { borderRadius: design.radius.pill },
        barred(),
        own.pressed() ? pressedSurface(material(), inBar) : {},
        rest.style,
      ]}
      focusVisibleStyle={focus(design.focus.offset)}
    >
      {typeof own.children === "string" ? <Text class="text-sm font-medium">{own.children}</Text> : <View class="flex-row items-center justify-center">{own.children}</View>}
    </Toggle>
  );
}

export function ToggleBar(props: ViewProps): JSX.Element {
  const [own, rest] = split(props, ["children"] as const);
  const material = useMaterial();
  return (
    <ToggleGroup
      {...rest}
      class={classes("flex-row gap-1 self-start", rest.class)}
      style={[
        material() === "glass" ? { ...glassSurface(true, "regular", null), borderRadius: design.radius.pill, padding: design.space.toggleBar.glass } : { ...controlFrost(token("muted"), material()), borderRadius: design.radius.pill, padding: design.space.toggleBar.solid },
        rest.style,
      ]}
    >
      <LiquidGlass inPage radius={design.radius.pill} />
      <InBar.Provider value={true}>{own.children}</InBar.Provider>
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
