import { Slider } from "nsh/base";
import { platform, token } from "nsh";
import type { Accessor, JSX, Signal, ViewProps, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { NativeSlider } from "starter-native";
import { idle, white, NativeRow } from "./Controls";
import { nativeFor } from "./Mix";
import { disabledDim, focusRing } from "./State";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";
import * as design from "./Design";

export function sliderThumb(): ViewStyle {
  const side = design.sized(design.height.sliderThumb);
  return {
    width: side,
    height: side,
    borderRadius: side / 2,
    backgroundColor: white(),
    borderWidth: design.border.hairline,
    borderColor: token("input"),
    boxShadow: [{ ...design.shadow.control, color: withAlpha(token("backdrop"), design.alpha.quarter) }],
  };
}

function sliderRail(length?: number): ViewStyle {
  const thick = design.sized(design.height.sliderRail);
  const look = { borderRadius: design.radius.pill, backgroundColor: idle(design.alpha.quarter) };
  return length === undefined ? { ...look, height: thick } : { ...look, width: thick, height: length };
}

function track(length?: number): ViewStyle {
  const grip = design.sized(design.height.row);
  return length === undefined ? { height: grip } : { width: grip, height: length };
}

// why: Android cuts a faded view at its own edges, and a thumb at either end hangs over them.
const FADING_CUTS = platform.os === "android";

function dimmed(upright: boolean): ViewStyle {
  if (!FADING_CUTS) return disabledDim();
  const overhang = design.sized(design.height.sliderThumb) / 2;
  return upright
    ? { ...disabledDim(), marginVertical: -overhang, paddingVertical: overhang }
    : { ...disabledDim(), marginHorizontal: -overhang, paddingHorizontal: overhang };
}

// why: AppKit's slider stands upright, UIKit's has no upright form.
const SYSTEM_STANDS_UPRIGHT = platform.os === "macos";
const FINE_STEPS = 1000;

export interface SliderControlProps {
  value: Accessor<number>;
  onChange?: (next: number) => void;
  min: number;
  max: number;
  step?: number;
  uprightLength?: number;
  logarithmic?: boolean;
  name?: string;
  disabled?: boolean;
  testID?: string;
  native?: boolean;
  class?: string;
  style?: ViewProps["style"];
}

function single(value: number | readonly number[]): number {
  return typeof value === "number" ? value : value[0];
}

function lengthCap(uprightLength: number | undefined): ViewStyle {
  return uprightLength === undefined ? { maxWidth: design.layout.fieldMax } : {};
}

export function SliderControl(props: SliderControlProps): JSX.Element {
  const label = () => props.name ?? t("ui.controls.value");
  const step = () => props.step ?? 1;
  const snap = (next: number) => Math.max(props.min, Math.min(props.max, Number((props.min + Math.round((next - props.min) / step()) * step()).toFixed(6))));
  const ratio = () => Math.log(props.max / props.min);
  const position = () => (props.logarithmic ? (Math.log(props.value() / props.min) / ratio()) * FINE_STEPS : props.value());
  const valueAt = (at: number) => (props.logarithmic ? props.min * Math.exp((Math.max(0, Math.min(FINE_STEPS, at)) / FINE_STEPS) * ratio()) : at);
  const system = () => props.native !== false && nativeFor("slider") && (props.uprightLength === undefined || SYSTEM_STANDS_UPRIGHT);
  const change = (next: number) => {
    if (props.onChange) props.onChange(next);
    else if ("set" in props.value) (props.value as Signal<number>).set(next);
  };
  return (
    <If
      when={system()}
      else={
        <Slider
          axis={props.uprightLength === undefined ? "horizontal" : "vertical"}
          scale={props.logarithmic ? "logarithmic" : "linear"}
          value={props.value()}
          onChange={(e) => change(snap(single(e.value)))}
          min={props.min}
          max={props.max}
          step={step()}
          disabled={props.disabled}
          accessibilityLabel={label()}
          testID={props.testID}
          class={classes("rounded-full", props.class)}
          style={[lengthCap(props.uprightLength), props.style]}
          focusVisibleStyle={focusRing()}
          disabledStyle={dimmed(props.uprightLength !== undefined)}
          trackClass={props.uprightLength === undefined ? "justify-center" : "items-center"}
          trackStyle={track(props.uprightLength)}
          indicatorStyle={sliderRail(props.uprightLength)}
          rangeStyle={{ borderRadius: design.radius.pill, backgroundColor: token("primary") }}
          thumbClass="shadow-raised"
          thumbStyle={sliderThumb()}
        />
      }
    >
      {() => (
        <NativeRow disabled={props.disabled} class={props.class} style={[props.uprightLength === undefined ? lengthCap(undefined) : track(props.uprightLength), props.style]}>
          <NativeSlider
            style={props.uprightLength === undefined ? {} : { height: props.uprightLength }}
            vertical={props.uprightLength !== undefined}
            value={position()}
            min={props.logarithmic ? 0 : props.min}
            max={props.logarithmic ? FINE_STEPS : props.max}
            tint={token("primary")}
            label={label()}
            accessibilityValue={{ min: props.min, max: props.max, now: props.value() }}
            testID={props.testID}
            onChange={(e) => {
              if (!props.disabled) change(snap(valueAt(e.value)));
            }}
          />
        </NativeRow>
      )}
    </If>
  );
}
