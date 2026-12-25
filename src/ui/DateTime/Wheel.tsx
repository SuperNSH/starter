import { effect, platform, signal, Text, token, untracked, View, Scroll } from "nsh";
import type { JSX, ScrollRef } from "nsh";
import { usePace } from "../Motion";
import { focusRing } from "../State";
import { withAlpha } from "../Tokens";
import * as design from "../Design";

const SETTLE_MS = 500;
const ON_ROW = 0.5;
const NUDGE = 0.25;

export function wheelRow(): number {
  return design.sized(design.height.row);
}

function clampIndex(index: number, count: number): number {
  return Math.min(count - 1, Math.max(0, index));
}

function snapsByItself(): boolean {
  // why: nsh on the web moves a snapping scroll view one snap point per wheel or touchpad scroll, however far it goes.
  return platform.os !== "web";
}

function rowAt(offset: number, count: number): number {
  return clampIndex(Math.round(offset / wheelRow()), count);
}

export interface WheelColumnProps {
  count?: number;
  labels?: readonly string[];
  value: number;
  width?: number;
  onPick: (index: number) => void;
  name: (text: string) => string;
  testID?: string;
}

export function WheelColumn(props: WheelColumnProps): JSX.Element {
  let scroller: ScrollRef | undefined;
  const pace = usePace();
  const mounted = Date.now();
  const count = () => props.labels?.length ?? props.count ?? 0;
  const label = (index: number) => props.labels?.[index] ?? String(index).padStart(2, "0");
  const start = untracked(() => props.value) * wheelRow();
  const over = signal(untracked(() => props.value));
  const lit = () => (snapsByItself() ? props.value : over());
  const restingRow = (offset: number) => {
    const index = rowAt(offset, count());
    const moved = offset / wheelRow() - props.value;
    if (snapsByItself() || index !== props.value || Math.abs(moved) < NUDGE) return index;
    return clampIndex(index + Math.sign(moved), count());
  };
  const settleOn = (index: number) => scroller?.scrollTo({ y: index * wheelRow(), animated: pace("fast") > 0 });
  const pick = (index: number) => {
    if (index !== props.value) props.onPick(index);
    settleOn(index);
  };
  effect(() => {
    const value = props.value;
    if (snapsByItself() || untracked(over) === value) return;
    settleOn(value);
  });
  return (
    <Scroll
      ref={(ref) => (scroller = ref)}
      testID={props.testID}
      style={{ width: props.width ?? design.sized(design.layout.wheelWidth), height: wheelRow() * design.layout.wheelVisible }}
      contentOffset={{ y: snapsByItself() ? props.value * wheelRow() : start }}
      snapToInterval={snapsByItself() ? wheelRow() : undefined}
      decelerationRate="fast"
      scrollbar={false}
      onScroll={(e) => {
        if (!snapsByItself()) over.set(rowAt(e.offset.y, count()));
      }}
      onScrollEnd={(e) => {
        // why: AppKit reports a scroll end while the popover first lays out, measured at 64 pt whatever the value (09:30 opened as 02:30).
        if (snapsByItself() && Date.now() - mounted < SETTLE_MS) {
          scroller?.scrollTo({ y: props.value * wheelRow(), animated: false });
          return;
        }
        const index = restingRow(e.offset.y);
        if (index !== props.value) props.onPick(index);
        // why: nsh on macOS ends a snap where a press catches it, between two rows, and scrolls no further.
        if (Math.abs(e.offset.y - index * wheelRow()) >= ON_ROW) settleOn(index);
      }}
    >
      <View style={{ height: wheelRow() * ((design.layout.wheelVisible - 1) / 2) }} />
      <Each of={Array.from({ length: count() }, (_, index) => index)} key="index">
        {(index) => {
          const text = () => label(index());
          const on = () => index() === lit();
          return (
            <View
              accessible
              role="button"
              testID={props.testID ? `${props.testID}-${text()}` : undefined}
              accessibilityLabel={props.name(text())}
              accessibilityState={{ selected: on() }}
              onPress={() => pick(index())}
              class="items-center justify-center"
              style={{ height: wheelRow() }}
              focusVisibleStyle={focusRing(design.focus.inset)}
            >
              <Text style={{ fontSize: design.sized(design.font.wheel), fontWeight: design.weight.medium, color: on() ? token("foreground") : withAlpha(token("foreground"), design.alpha.strong) }}>
                {text()}
              </Text>
            </View>
          );
        }}
      </Each>
      <View style={{ height: wheelRow() * ((design.layout.wheelVisible - 1) / 2) }} />
    </Scroll>
  );
}

export function WheelColon(): JSX.Element {
  return <Text style={{ fontSize: design.sized(design.font.wheel), fontWeight: design.weight.medium, color: token("foreground") }}>:</Text>;
}

export interface WheelPairProps {
  children?: JSX.Element;
}

export function WheelPair(props: WheelPairProps): JSX.Element {
  return (
    <View class="flex-row items-center justify-center">
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: wheelRow() * ((design.layout.wheelVisible - 1) / 2),
          height: wheelRow(),
          borderRadius: design.radius.control,
          backgroundColor: withAlpha(token("muted-foreground"), design.alpha.tint),
          pointerEvents: "none",
        }}
      />
      {props.children}
    </View>
  );
}
