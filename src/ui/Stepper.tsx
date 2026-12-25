import { token, View, Image } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { JSX, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { NativeStepper } from "starter-native";
import { fieldHeight, fieldSurface } from "./Field";
import { nativeFor } from "./Mix";
import { disabledDim, focusRing, hoverWash, pressWash } from "./State";
import { withAlpha } from "./Tokens";
import { svgUri, MINUS, PLUS } from "./Icons";
import * as design from "./Design";

export interface StepperProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  name?: string | null;
  disabled?: boolean;
  testID?: string;
  native?: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

interface HalfProps {
  svg: string;
  name: string;
  enabled: boolean;
  dimmed: boolean;
  onPress: () => void;
  testID?: string;
}

function Half(props: HalfProps): JSX.Element {
  return (
    <BaseButton
      accessibilityLabel={props.name}
      testID={props.testID}
      disabled={!props.enabled}
      onPress={props.onPress}
      class="flex-1 items-center justify-center"
      hitSlop={{ top: design.space.hitSlop.stepper, bottom: design.space.hitSlop.stepper }}
      style={{ height: "100%" }}
      hoverStyle={props.enabled ? hoverWash() : {}}
      activeStyle={props.enabled ? pressWash() : {}}
      disabledStyle={props.dimmed ? {} : disabledDim()}
      focusVisibleStyle={focusRing(design.focus.inset)}
    >
      <Image
        src={svgUri(props.svg)}
        style={{ width: design.sized(design.icon.compact), height: design.sized(design.icon.compact), tintColor: token("foreground") }}
      />
    </BaseButton>
  );
}

export function Stepper(props: StepperProps): JSX.Element {
  const min = () => props.min ?? 0;
  const max = () => props.max ?? 100;
  const step = () => props.step ?? 1;
  const move = (by: number) => {
    if (!props.disabled) props.onChange(clamp(props.value + by, min(), max()));
  };
  const pill = (): ViewStyle => {
    const height = fieldHeight();
    return { width: Math.max(design.sized(design.layout.stepperWidth), height * design.layout.stepperAspect), height, borderRadius: design.radius.control, overflow: "hidden", opacity: props.disabled ? design.opacity.disabled : 1 };
  };
  return (
    <If
      when={(props.native ?? true) && nativeFor("stepper")}
      else={
        <View testID={props.testID} role="group" accessibilityLabel={props.name ?? undefined} class="flex-row items-center" style={[pill(), fieldSurface()]}>
          <Half
            svg={MINUS}
            name={t("ui.stepper.decrement")}
            enabled={!props.disabled && props.value > min()}
            dimmed={props.disabled === true}
            onPress={() => move(-step())}
            testID={props.testID ? `${props.testID}-decrement` : undefined}
          />
          <View style={{ width: design.border.hairline, height: "50%", backgroundColor: withAlpha(token("foreground"), design.alpha.medium) }} />
          <Half
            svg={PLUS}
            name={t("ui.stepper.increment")}
            enabled={!props.disabled && props.value < max()}
            dimmed={props.disabled === true}
            onPress={() => move(step())}
            testID={props.testID ? `${props.testID}-increment` : undefined}
          />
        </View>
      }
    >
      {() => (
        <View style={{ opacity: props.disabled ? design.opacity.disabled : 1, pointerEvents: props.disabled ? "none" : "auto" }}>
          <NativeStepper
            testID={props.testID}
            value={props.value}
            min={min()}
            max={max()}
            step={step()}
            tint={token("primary")}
            label={props.name ?? undefined}
            accessibilityState={{ disabled: props.disabled }}
            onChange={(e) => {
              if (!props.disabled) props.onChange(e.value);
            }}
          />
        </View>
      )}
    </If>
  );
}
