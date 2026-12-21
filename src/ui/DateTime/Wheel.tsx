import { platform, Text, token, View, Scroll } from "nsh";
import type { JSX, ScrollRef } from "nsh";
import { withAlpha } from "../Tokens";

const VISIBLE = 5;
const LEAD = 2;
const SETTLE_MS = 500;

export function wheelRow(): number {
  return platform.desktop ? 32 : 40;
}

function clampIndex(index: number, count: number): number {
  return Math.min(count - 1, Math.max(0, index));
}

export interface WheelColumnProps {
  count?: number;
  labels?: readonly string[];
  value: number;
  onPick: (index: number) => void;
  name: (text: string) => string;
  testID?: string;
}

export function WheelColumn(props: WheelColumnProps): JSX.Element {
  let scroller: ScrollRef | undefined;
  const mounted = Date.now();
  const count = () => props.labels?.length ?? props.count ?? 0;
  const label = (index: number) => props.labels?.[index] ?? String(index).padStart(2, "0");
  const pick = (index: number) => {
    if (index !== props.value) props.onPick(index);
    scroller?.scrollTo({ y: index * wheelRow(), animated: true });
  };
  return (
    <Scroll
      ref={(ref) => (scroller = ref)}
      testID={props.testID}
      style={{ width: platform.desktop ? 56 : 68, height: wheelRow() * VISIBLE }}
      contentOffset={{ y: props.value * wheelRow() }}
      snapToInterval={wheelRow()}
      decelerationRate="fast"
      scrollbar={false}
      onScrollEnd={(e) => {
        // why: AppKit reports a scroll end while the popover first lays out, measured at 64 pt whatever the value (09:30 opened as 02:30).
        if (Date.now() - mounted < SETTLE_MS) {
          scroller?.scrollTo({ y: props.value * wheelRow(), animated: false });
          return;
        }
        const index = clampIndex(Math.round(e.offset.y / wheelRow()), count());
        if (index !== props.value) props.onPick(index);
      }}
    >
      <View style={{ height: wheelRow() * LEAD }} />
      <Each of={Array.from({ length: count() }, (_, index) => index)} key="index">
        {(index) => {
          const text = () => label(index());
          const on = () => index() === props.value;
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
            >
              <Text style={{ fontSize: platform.desktop ? 17 : 22, fontWeight: on() ? 600 : 400, color: on() ? token("foreground") : withAlpha(token("foreground"), 0.45) }}>
                {text()}
              </Text>
            </View>
          );
        }}
      </Each>
      <View style={{ height: wheelRow() * LEAD }} />
    </Scroll>
  );
}

export function WheelColon(): JSX.Element {
  return <Text style={{ fontSize: platform.desktop ? 17 : 22, fontWeight: 600, color: token("foreground") }}>:</Text>;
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
          top: wheelRow() * LEAD,
          height: wheelRow(),
          borderRadius: 10,
          backgroundColor: withAlpha(token("muted-foreground"), 0.16),
          pointerEvents: "none",
        }}
      />
      {props.children}
    </View>
  );
}
