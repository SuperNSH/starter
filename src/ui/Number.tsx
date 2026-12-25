import { NumberInput, OtpInput } from "nsh/base";
import { split, token, View } from "nsh";
import type { NumberInputProps, OtpInputProps } from "nsh/base";
import type { Accessor, InputStyle, JSX, Signal, ViewStyle } from "nsh";
import { fieldHeight, fieldSurface } from "./Field";
import { fieldText } from "./Popups";
import { nativeFor } from "./Mix";
import { Stepper } from "./Stepper";
import { disabledDim } from "./State";
import * as design from "./Design";
import { placeholderInk } from "./Tokens";

const HIDDEN: ViewStyle = { display: "none" };

function numberInputStyle(height: number): InputStyle {
  return {
    ...(fieldSurface() as InputStyle),
    width: design.sized(design.layout.numberWidth),
    height,
    paddingHorizontal: design.space.md,
    fontSize: fieldText(),
    color: token("foreground"),
    placeholderColor: placeholderInk(),
    caretColor: token("primary"),
  };
}

export interface NumberFieldProps extends Pick<NumberInputProps, "ref" | "onFocus" | "onBlur"> {
  name?: string | null;
  value: Accessor<number | null>;
  onChange?: (next: number | null) => void;
  placeholder: string;
  min?: number | null;
  max?: number | null;
  step?: number;
  testID?: string;
  native?: boolean;
  disabled?: boolean;
}

const NUMBER_OWN = ["name", "value", "onChange", "placeholder", "min", "max", "step", "testID", "native", "disabled"] as const;

export function NumberField(props: NumberFieldProps): JSX.Element {
  const [own, rest] = split(props, NUMBER_OWN);
  const min = () => (own.min === null ? -Number.MAX_SAFE_INTEGER : (own.min ?? 0));
  const max = () => (own.max === null ? Number.MAX_SAFE_INTEGER : (own.max ?? 1_000_000));
  const report = (next: number | null) => {
    if (own.onChange) own.onChange(next);
    else (own.value as Signal<number | null>).set(next);
  };
  return (
    <View class="flex-row items-center" style={{ gap: design.space.md }}>
      <NumberInput
        {...rest}
        accessibilityLabel={own.name ?? undefined}
        testID={own.testID}
        value={own.value()}
        onChange={(e) => report(e.value)}
        placeholder={own.placeholder}
        min={own.min === null ? null : min()}
        max={own.max === null ? null : max()}
        step={own.step ?? 1}
        disabled={own.disabled}
        disabledStyle={disabledDim()}
        inputClass="transition-colors focus:outline-2 focus:outline-offset-2 focus:outline-ring"
        inputStyle={numberInputStyle(fieldHeight())}
        decrementButtonStyle={HIDDEN}
        incrementButtonStyle={HIDDEN}
      />
      <Stepper
        name={own.name}
        value={own.value() ?? Math.max(min(), 0)}
        min={min()}
        max={max()}
        step={own.step}
        onChange={(next) => report(Number(next.toFixed(6)))}
        native={own.native}
        disabled={own.disabled}
        testID={own.testID ? `${own.testID}-stepper` : undefined}
      />
    </View>
  );
}

export interface OtpFieldProps extends Pick<OtpInputProps, "ref" | "onFocus" | "onBlur"> {
  name?: string | null;
  value: Accessor<string>;
  onChange?: (next: string) => void;
  length: number;
  groups: number;
  testID?: string;
}

const OTP_OWN = ["name", "value", "onChange", "length", "groups", "testID"] as const;

export function OtpField(props: OtpFieldProps): JSX.Element {
  const [own, rest] = split(props, OTP_OWN);
  return (
    <OtpInput
      {...rest}
      accessibilityLabel={own.name ?? undefined}
      testID={own.testID}
      length={own.length}
      groups={own.groups}
      value={own.value()}
      onChange={(e) => {
        if (own.onChange) own.onChange(e.value);
        else (own.value as Signal<string>).set(e.value);
      }}
      class="flex-row items-center gap-3 self-start"
      groupClass="flex-row gap-2"
      cellClass="w-8 items-center justify-center rounded-(--radius-control) border border-input bg-background text-base text-center text-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring disabled:opacity-50"
      cellStyle={{ height: fieldHeight(), backgroundColor: fieldSurface().backgroundColor }}
      caretClass="h-4 rounded-full bg-foreground"
      caretStyle={{ width: design.border.strong }}
    />
  );
}
