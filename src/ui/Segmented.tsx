import { colorScheme, platform, split, Text, token } from "nsh";
import { Tab, Tabs } from "nsh/base";
import type { Accessor, JSX, ViewProps, ViewStyle } from "nsh";
import { NativeSegmented } from "starter-native";
import { focusRing } from "./Button";
import { useMaterial } from "./Glass";
import type { Material } from "./Glass";
import { controlFrost, glassSurface, selectedPill, SOLID_RADIUS } from "./GlassButton";
import { nativeFor } from "./Mix";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";
import * as design from "./Design";
import { LiquidGlass } from "./LiquidGlass";

export type TrackSize = "segment" | "tab";

export function trackHeight(): number {
  return design.sized(design.height.segmentTrack);
}

function labelSize(size: TrackSize): number {
  return design.sized(size === "tab" ? design.font.tab : design.font.segment);
}

function sidePadding(size: TrackSize, entries: number): number {
  if (!platform.desktop && entries > design.layout.segmentCrowd) return design.space.segmented.crowded;
  return design.sized(size === "tab" ? design.space.segmented.tab : design.space.segmented.segment);
}

function capsule(height: number, inset: number): ViewStyle {
  return {
    top: inset,
    bottom: inset,
    borderRadius: (height - inset * 2) / 2,
    backgroundColor: withAlpha(token("foreground"), design.alpha.capsuleFill),
    borderWidth: design.border.hairline,
    borderColor: withAlpha(token("foreground"), design.alpha.capsuleEdge),
    boxShadow: [{ ...design.shadow.capsule, color: withAlpha(token("background"), design.alpha.capsuleShadow) }],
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
  size: TrackSize;
  variant?: TrackVariant;
}

const TRACK_OWN = ["entries", "selected", "onSelect", "size", "variant", "children"] as const;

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
  const inset = design.space.segmented.inset;
  if (variant === "underline") return { bottom: 0, height: design.height.underline, borderRadius: design.radius.underline, backgroundColor: token("primary") };
  if (variant === "pill") return { top: inset, bottom: inset, borderRadius: height / 2, backgroundColor: withAlpha(token("primary"), design.alpha.pillIndicator) };
  if (variant === "outline") return { top: inset, bottom: inset, borderRadius: design.radius.controlInner, borderWidth: design.border.hairline, borderColor: token("primary"), backgroundColor: withAlpha(token("primary"), design.alpha.outlineIndicator) };
  if (material === "glass") return capsule(height, inset);
  return {
    top: inset,
    bottom: inset,
    borderRadius: (height - inset * 2) / 2,
    backgroundColor: selectedPill(),
    boxShadow: colorScheme() === "dark" ? undefined : [{ ...design.shadow.indicator, color: withAlpha(token("foreground"), design.alpha.indicatorShadow) }],
  };
}

// why: nsh/base Tabs springs its indicator to the selected tab natively, and moves it at once under reduced motion.
function Track(props: GlassTrackProps & { material: Material }): JSX.Element {
  const [own, rest] = split(props, [...TRACK_OWN, "material"] as const);
  const height = () => trackHeight();
  const variant = () => own.variant ?? "segmented";
  const padding = () => (variant() === "underline" || variant() === "pill" ? 0 : design.space.segmented.inset);
  const inner = () => height() - design.space.segmented.inset * 2;
  const round = (side: number) => (variant() === "pill" || variant() === "segmented" ? side / 2 : design.radius.controlInner);
  return (
    <Tabs
      {...rest}
      orientation="horizontal"
      class={classes("flex-row self-start items-center", rest.class)}
      style={[{ height: height(), padding: padding(), gap: design.space.segmented.gap }, trackStyle(own.material, height(), variant()), rest.style]}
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
              style={{ height: inner(), paddingHorizontal: sidePadding(own.size, own.entries.length), borderRadius: round(inner()) }}
              disabledStyle={{ opacity: design.opacity.disabled }}
              focusVisibleStyle={focusRing()}
            >
              <Text style={{ fontSize: labelSize(own.size), fontWeight: design.weight.medium, numberOfLines: 1, color: on() ? token("foreground") : token("muted-foreground") }}>{entry().label}</Text>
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
    <If when={own.native ?? nativeFor("segmented")} else={<GlassTrack {...rest} entries={own.options} selected={index} onSelect={choose} size="segment" />}>
      {() => (
        <NativeSegmented
          items={own.options.map((option) => option.label)}
          selected={index()}
          tint={token("primary")}
          label={rest.accessibilityLabel}
          testID={rest.testID}
          style={rest.style}
          onChange={(e) => choose(e.index)}
        />
      )}
    </If>
  );
}