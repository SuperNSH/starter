import { Slider } from "nsh/base";
import { token } from "nsh";
import type { JSX, Signal, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { NativeSlider } from "starter-native";
import { focus, idle, white, NativeRow } from "./Controls";
import { nativeFor } from "./Mix";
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
    boxShadow: [{ ...design.shadow.sliderThumb, color: withAlpha(token("backdrop"), design.alpha.sliderShadow) }],
  };
}

function sliderRail(): ViewStyle {
  return { height: design.sized(design.height.sliderRail), borderRadius: design.radius.sliderRail, backgroundColor: idle(design.alpha.sliderRail) };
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
          disabledStyle={{ opacity: design.opacity.disabled }}
          trackClass="justify-center"
          trackStyle={{ height: design.sized(design.height.sliderTrack) }}
          indicatorStyle={sliderRail()}
          rangeStyle={{ borderRadius: design.radius.sliderRail, backgroundColor: token("primary") }}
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
