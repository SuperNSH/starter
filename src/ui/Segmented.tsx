import { platform, split, Text, token } from "nsh";
import { Tab, Tabs } from "nsh/base";
import type { Accessor, JSX, ViewProps, ViewStyle } from "nsh";
import { NativeSegmented } from "starter-native";
import { focusRing } from "./Button";
import { useGlass } from "./Glass";
import { glassSurface } from "./GlassButton";
import { nativeFor } from "./Mix";
import { classes } from "./Style";
import { glassSelected, glassSelectedEdge, withAlpha } from "./Tokens";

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

function sidePadding(size: TrackSize): number {
  if (platform.desktop) return size === "tab" ? 16 : 14;
  return size === "tab" ? 22 : 18;
}

function pill(height: number): ViewStyle {
  return {
    top: INSET,
    bottom: INSET,
    borderRadius: (height - INSET * 2) / 2,
    backgroundColor: glassSelected(),
    borderWidth: 1,
    borderColor: glassSelectedEdge(),
    boxShadow: [{ x: 0, y: 1, blur: 4, color: withAlpha(token("foreground"), 0.12) }],
  };
}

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
}

const TRACK_OWN = ["entries", "selected", "onSelect", "size", "children"] as const;

// nsh/base Tabs springs its indicator to the selected tab natively, and moves it at once under reduced motion.
export function GlassTrack(props: GlassTrackProps): JSX.Element {
  const [own, rest] = split(props, TRACK_OWN);
  const glass = useGlass();
  const height = () => trackHeight(own.size);
  const inner = () => height() - INSET * 2;
  return (
    <Tabs
      {...rest}
      orientation="horizontal"
      class={classes("flex-row self-start items-center", rest.class)}
      style={[{ height: height(), padding: INSET, gap: 2, borderRadius: height() / 2 }, glassSurface(glass(), "regular", null), rest.style]}
      indicatorStyle={pill(height())}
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
              style={{ height: inner(), paddingHorizontal: sidePadding(own.size), borderRadius: inner() / 2 }}
              disabledStyle={{ opacity: 0.4 }}
              focusVisibleStyle={focusRing()}
            >
              <Text style={{ fontSize: labelSize(own.size), fontWeight: on() ? 600 : 500, numberOfLines: 1, color: token("foreground") }}>{entry().label}</Text>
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
