import { colorScheme, platform, split, Text, token } from "nsh";
import { Tab, Tabs } from "nsh/base";
import type { Accessor, JSX, ViewProps, ViewStyle } from "nsh";
import { NativeSegmented } from "starter-native";
import { useMaterial } from "./Glass";
import type { Material } from "./Glass";
import { controlFrost, glassSurface, selectedPill, SOLID_RADIUS } from "./GlassButton";
import { nativeFor } from "./Mix";
import { disabledDim, focusRing, hoverWash, pressWash } from "./State";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";
import * as design from "./Design";
import { LiquidGlass } from "./LiquidGlass";

export function trackHeight(): number {
  return design.sized(design.height.control.medium);
}

function sidePadding(entries: number): number {
  return !platform.desktop && entries > design.layout.segmentCrowd ? design.space.sm : design.space.lg;
}

function capsule(height: number, inset: number): ViewStyle {
  return {
    top: inset,
    bottom: inset,
    borderRadius: (height - inset * 2) / 2,
    backgroundColor: withAlpha(token("foreground"), design.alpha.tint),
    borderWidth: design.border.hairline,
    borderColor: withAlpha(token("foreground"), design.alpha.light),
    boxShadow: [{ ...design.shadow.capsule, color: withAlpha(token("background"), design.alpha.half) }],
  };
}

export type TrackVariant = "segmented" | "underline" | "pill" | "outline";

export interface GlassTrackEntry {
  label: string;
  testID?: string;
  disabled?: boolean;
}

export interface GlassTrackProps extends ViewProps {
  entries: readonly GlassTrackEntry[];
  selected: Accessor<number>;
  onSelect: (index: number) => void;
  variant?: TrackVariant;
}

const TRACK_OWN = ["entries", "selected", "onSelect", "variant", "children"] as const;

export function GlassTrack(props: GlassTrackProps): JSX.Element {
  const material = useMaterial();
  return <Track {...props} material={material()} />;
}

function trackStyle(material: Material, height: number, variant: TrackVariant): ViewStyle {
  if (variant === "underline") return { borderBottomWidth: design.border.hairline, borderColor: token("border") };
  if (variant === "pill") return {};
  if (variant === "outline") return { borderWidth: design.border.hairline, borderColor: token("border"), borderRadius: SOLID_RADIUS };
  if (material === "glass") return { ...glassSurface(true, "regular", null), borderRadius: height / 2 };
  return { ...controlFrost(token("muted"), material), borderRadius: height / 2 };
}

function indicator(material: Material, height: number, variant: TrackVariant): ViewStyle {
  const inset = design.space.inset;
  if (variant === "underline") return { bottom: 0, height: design.border.strong, borderRadius: design.radius.pill, backgroundColor: token("primary") };
  if (variant === "pill") return { top: inset, bottom: inset, borderRadius: height / 2, backgroundColor: withAlpha(token("primary"), design.alpha.tint) };
  if (variant === "outline") return { top: inset, bottom: inset, borderRadius: design.radius.inner, borderWidth: design.border.hairline, borderColor: token("primary"), backgroundColor: withAlpha(token("primary"), design.alpha.light) };
  if (material === "glass") return capsule(height, inset);
  return {
    top: inset,
    bottom: inset,
    borderRadius: (height - inset * 2) / 2,
    backgroundColor: selectedPill(),
    boxShadow: colorScheme() === "dark" ? undefined : [{ ...design.shadow.control, color: withAlpha(token("foreground"), design.alpha.light) }],
  };
}

// why: nsh/base Tabs springs its indicator to the selected tab natively, and moves it at once under reduced motion.
function Track(props: GlassTrackProps & { material: Material }): JSX.Element {
  const [own, rest] = split(props, [...TRACK_OWN, "material"] as const);
  const height = () => trackHeight();
  const variant = () => own.variant ?? "segmented";
  const padding = () => (variant() === "underline" || variant() === "pill" ? 0 : design.space.inset);
  const inner = () => height() - design.space.inset * 2;
  const round = (side: number) => (variant() === "pill" || variant() === "segmented" ? side / 2 : design.radius.inner);
  return (
    <Tabs
      {...rest}
      orientation="horizontal"
      class={classes("flex-row self-start items-center", rest.class)}
      style={[{ height: height(), padding: padding(), gap: design.space.tight }, trackStyle(own.material, height(), variant()), rest.style]}
      indicatorStyle={indicator(own.material, height(), variant())}
    >
      <If when={variant() === "segmented"}>
        <LiquidGlass inPage radius={height() / 2} />
      </If>
      <Each of={own.entries as GlassTrackEntry[]} key="index">
        {(entry, at) => {
          const on = () => own.selected() === at();
          return (
            <Tab
              testID={entry().testID}
              disabled={entry().disabled}
              selected={on()}
              onPress={() => own.onSelect(at())}
              class="items-center justify-center"
              style={{ height: inner(), paddingHorizontal: sidePadding(own.entries.length), borderRadius: round(inner()) }}
              hoverStyle={on() ? {} : hoverWash()}
              activeStyle={on() ? {} : pressWash()}
              disabledStyle={disabledDim()}
              focusVisibleStyle={focusRing()}
            >
              <Text style={{ fontSize: design.sized(design.font.control), fontWeight: design.weight.medium, numberOfLines: 1, color: on() ? token("foreground") : token("muted-foreground") }}>{entry().label}</Text>
            </Tab>
          );
        }}
      </Each>
    </Tabs>
  );
}

export interface SegmentOption {
  value: string;
  label: string;
  testID?: string;
  disabled?: boolean;
}

export interface SegmentedProps extends ViewProps {
  options: readonly SegmentOption[];
  selected: Accessor<string>;
  onSelect: (value: string) => void;
  native?: boolean;
}

const SEGMENTED_OWN = ["options", "selected", "onSelect", "native", "children"] as const;

export function Segmented(props: SegmentedProps): JSX.Element {
  const [own, rest] = split(props, SEGMENTED_OWN);
  const index = () => own.options.findIndex((option) => option.value === own.selected());
  const choose = (at: number) => {
    const option = own.options[at];
    if (option !== undefined && !option.disabled && option.value !== own.selected()) own.onSelect(option.value);
  };
  return (
    <If when={own.native ?? nativeFor("segmented")} else={<GlassTrack {...rest} entries={own.options} selected={index} onSelect={choose} />}>
      {() => (
        <NativeSegmented
          items={own.options.map((option) => option.label)}
          selected={index()}
          label={rest.accessibilityLabel}
          testID={rest.testID}
          style={rest.style}
          onChange={(e) => choose(e.index)}
        />
      )}
    </If>
  );
}

export interface SegmentedLabelsProps extends Omit<SegmentedProps, "options" | "selected" | "onSelect"> {
  labels: readonly string[];
  selected: Accessor<number>;
  onSelect: (index: number) => void;
}

const LABELS_OWN = ["labels", "selected", "onSelect", "children"] as const;

export function SegmentedLabels(props: SegmentedLabelsProps): JSX.Element {
  const [own, rest] = split(props, LABELS_OWN);
  return <Segmented {...rest} options={own.labels.map((label, at) => ({ value: String(at), label }))} selected={() => String(own.selected())} onSelect={(at) => own.onSelect(Number(at))} />;
}
