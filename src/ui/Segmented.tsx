import { platform, split, Text, token } from "nsh";
import { Tab, Tabs } from "nsh/base";
import type { Accessor, JSX, ViewProps, ViewStyle } from "nsh";
import { NativeSegmented } from "starter-native";
import { focusRing } from "./Button";
import { useLook } from "./Glass";
import type { Look } from "./Glass";
import { glassSurface, SOLID_RADIUS } from "./GlassButton";
import { nativeFor } from "./Mix";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";

export type TrackSize = "segment" | "tab";

const INSET = 3;

export function trackHeight(size: TrackSize): number {
  if (platform.desktop) return size === "tab" ? 36 : 32;
  return size === "tab" ? 44 : 38;
}

function labelSize(size: TrackSize): number {
  if (platform.desktop) return size === "tab" ? 14 : 13;
  return size === "tab" ? 16 : 15;
}

function sidePadding(size: TrackSize, entries: number): number {
  if (platform.desktop) return size === "tab" ? 16 : 14;
  if (entries > 3) return 8;
  return size === "tab" ? 22 : 18;
}

function pill(height: number): ViewStyle {
  return {
    top: INSET,
    bottom: INSET,
    borderRadius: (height - INSET * 2) / 2,
    backgroundColor: withAlpha(token("foreground"), 0.16),
    borderWidth: 1,
    borderColor: withAlpha(token("foreground"), 0.1),
    boxShadow: [{ x: 0, y: 2, blur: 8, color: withAlpha(token("background"), 0.5) }],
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
  const look = useLook();
  return <Track {...props} look={look()} />;
}

function trackStyle(look: Look, height: number, variant: TrackVariant): ViewStyle {
  if (variant === "underline") return { borderBottomWidth: 1, borderColor: token("border") };
  if (variant === "pill") return {};
  if (variant === "outline") return { borderWidth: 1, borderColor: token("border"), borderRadius: SOLID_RADIUS + 2 };
  if (look === "glass") return { ...glassSurface(true, "regular", null), borderRadius: height / 2 };
  return { backgroundColor: token("muted"), borderRadius: SOLID_RADIUS + 2 };
}

function indicator(look: Look, height: number, variant: TrackVariant): ViewStyle {
  if (variant === "underline") return { bottom: 0, height: 2, borderRadius: 1, backgroundColor: token("primary") };
  if (variant === "pill") return { top: INSET, bottom: INSET, borderRadius: height / 2, backgroundColor: withAlpha(token("primary"), 0.16) };
  if (variant === "outline") return { top: INSET, bottom: INSET, borderRadius: SOLID_RADIUS, borderWidth: 1, borderColor: token("primary"), backgroundColor: withAlpha(token("primary"), 0.08) };
  if (look === "glass") return pill(height);
  return {
    top: INSET,
    bottom: INSET,
    borderRadius: SOLID_RADIUS,
    backgroundColor: token("background"),
    boxShadow: [{ x: 0, y: 1, blur: 3, color: withAlpha(token("foreground"), 0.1) }],
  };
}

// why: nsh/base Tabs springs its indicator to the selected tab natively, and moves it at once under reduced motion.
function Track(props: GlassTrackProps & { look: Look }): JSX.Element {
  const [own, rest] = split(props, [...TRACK_OWN, "look"] as const);
  const round = (side: number) => (own.look === "glass" ? side / 2 : SOLID_RADIUS);
  const height = () => trackHeight(own.size);
  const variant = () => own.variant ?? "segmented";
  const inner = () => height() - INSET * 2;
  return (
    <Tabs
      {...rest}
      orientation="horizontal"
      class={classes("flex-row self-start items-center", rest.class)}
      style={[{ height: height(), padding: INSET, gap: 2 }, trackStyle(own.look, height(), variant()), rest.style]}
      indicatorStyle={indicator(own.look, height(), variant())}
    >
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
              disabledStyle={{ opacity: 0.5 }}
              focusVisibleStyle={focusRing()}
            >
              <Text style={{ fontSize: labelSize(own.size), fontWeight: 500, numberOfLines: 1, color: on() ? token("foreground") : token("muted-foreground") }}>{entry().label}</Text>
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
