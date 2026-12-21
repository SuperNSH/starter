import { Slider } from "nsh/base";
import { token } from "nsh";
import type { JSX, Signal, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { NativeSlider } from "starter-native";
import { focus, touch, idle, white, NativeRow } from "./Controls";
import { nativeFor } from "./Mix";
import { withAlpha } from "./Tokens";

export function sliderThumb(): ViewStyle {
  const side = touch() ? 28 : 24;
  return {
    width: side,
    height: side,
    borderRadius: side / 2,
    backgroundColor: white(),
    borderWidth: 1,
    borderColor: token("input"),
    boxShadow: [{ x: 0, y: 1, blur: 4, color: withAlpha(token("backdrop"), 0.25) }],
  };
}

function sliderRail(): ViewStyle {
  return { height: touch() ? 6 : 4, borderRadius: 3, backgroundColor: idle(0.25) };
}

export interface SliderControlProps {
  name?: string;
  value: Signal<number>;
  min: number;
  max: number;
  disabled?: boolean;
  testID?: string;
  native?: boolean;
}

export function SliderControl(props: SliderControlProps): JSX.Element {
  const label = () => props.name ?? t("ui.controls.value");
  return (
    <If
      when={props.native !== false && nativeFor("slider")}
      else={
        <Slider
          value={props.value()}
          onChange={(e) => props.value.set(typeof e.value === "number" ? e.value : e.value[0])}
          min={props.min}
          max={props.max}
          step={1}
          disabled={props.disabled}
          accessibilityLabel={label()}
          testID={props.testID}
          class="rounded-full"
          focusVisibleStyle={focus()}
          disabledStyle={{ opacity: 0.5 }}
          trackClass="justify-center"
          trackStyle={{ height: touch() ? 36 : 28 }}
          indicatorStyle={sliderRail()}
          rangeStyle={{ borderRadius: 3, backgroundColor: token("primary") }}
          thumbClass="shadow-md"
          thumbStyle={sliderThumb()}
        />
      }
    >
      {() => (
        <NativeRow disabled={props.disabled}>
          <NativeSlider
            value={props.value()}
            min={props.min}
            max={props.max}
            tint={token("primary")}
            label={label()}
            testID={props.testID}
            onChange={(e) => {
              if (!props.disabled) props.value.set(Math.round(e.value));
            }}
          />
        </NativeRow>
      )}
    </If>
  );
}
