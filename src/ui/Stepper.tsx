import { platform, token, View, Image } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { JSX, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { NativeStepper } from "starter-native";
import { fieldSurface } from "./Field";
import { focusRing } from "./GlassButton";
import { nativeFor } from "./Mix";
import { withAlpha } from "./Tokens";
import { svgUri, MINUS, PLUS } from "./Icons";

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
  height?: number;
}

export function stepperSize(): { width: number; height: number } {
  return platform.desktop ? { width: 80, height: 28 } : { width: 94, height: 32 };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

interface HalfProps {
  svg: string;
  name: string;
  enabled: boolean;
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
      hitSlop={{ top: 6, bottom: 6 }}
      style={{ height: "100%" }}
      activeStyle={{ backgroundColor: withAlpha(token("foreground"), 0.1) }}
      focusVisibleStyle={focusRing()}
    >
      <Image
        src={svgUri(props.svg)}
        style={{ width: platform.desktop ? 14 : 18, height: platform.desktop ? 14 : 18, tintColor: props.enabled ? token("foreground") : withAlpha(token("foreground"), 0.28) }}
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
    const base = stepperSize();
    const height = props.height ?? base.height;
    return { width: Math.max(base.width, height * 2.5), height, borderRadius: 8, overflow: "hidden", opacity: props.disabled ? 0.4 : 1 };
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
            onPress={() => move(-step())}
            testID={props.testID ? `${props.testID}-decrement` : undefined}
          />
          <View style={{ width: 1, height: "50%", backgroundColor: withAlpha(token("foreground"), 0.18) }} />
          <Half
            svg={PLUS}
            name={t("ui.stepper.increment")}
            enabled={!props.disabled && props.value < max()}
            onPress={() => move(step())}
            testID={props.testID ? `${props.testID}-increment` : undefined}
          />
        </View>
      }
    >
      {() => (
        <View style={{ opacity: props.disabled ? 0.4 : 1, pointerEvents: props.disabled ? "none" : "auto" }}>
          <NativeStepper
            testID={props.testID}
            value={props.value}
            min={min()}
            max={max()}
            step={step()}
            tint={token("primary")}
            label={props.name ?? undefined}
            onChange={(e) => {
              if (!props.disabled) props.onChange(e.value);
            }}
          />
        </View>
      )}
    </If>
  );
}
