import { NumberInput, OtpInput } from "nsh/base";
import { split, token, View } from "nsh";
import type { InputStyle, JSX, Signal, ViewStyle } from "nsh";
import { fieldHeight, fieldSurface } from "./Field";
import { fieldText } from "./Popups";
import { nativeFor } from "./Mix";
import { Stepper } from "./Stepper";
import * as design from "./Design";
import { placeholderInk } from "./Tokens";

const HIDDEN: ViewStyle = { display: "none" };

export function numberInputStyle(height: number): InputStyle {
  return {
    ...(fieldSurface() as InputStyle),
    width: design.sized(design.layout.numberWidth),
    height,
    paddingHorizontal: design.space.field.side,
    fontSize: fieldText(),
    color: token("foreground"),
    placeholderColor: placeholderInk(),
  };
}

export interface NumberFieldProps {
  name?: string | null;
  value: Signal<number | null>;
  onChange?: (next: number | null) => void;
  placeholder: string;
  min?: number;
  max?: number;
  testID?: string;
  native?: boolean;
}

const NUMBER_OWN = ["name", "value", "onChange", "placeholder", "min", "max", "testID", "native"] as const;

export function NumberField(props: NumberFieldProps): JSX.Element {
  const [own, rest] = split(props, NUMBER_OWN);
  const min = () => own.min ?? 0;
  const max = () => own.max ?? 1_000_000;
  const report = (next: number | null) => {
    if (own.onChange) own.onChange(next);
    else own.value.set(next);
  };
  return (
    <View class="flex-row items-center" style={{ gap: design.space.number.gap }}>
      <NumberInput
        {...rest}
        accessibilityLabel={own.name ?? undefined}
        testID={own.testID}
        value={own.value()}
        onChange={(e) => report(e.value)}
        placeholder={own.placeholder}
        min={min()}
        max={max()}
        step={1}
        inputStyle={numberInputStyle(fieldHeight())}
        decrementButtonStyle={HIDDEN}
        incrementButtonStyle={HIDDEN}
      />
      <Stepper
        name={own.name}
        value={own.value() ?? min()}
        min={min()}
        max={max()}
        onChange={report}
        native={own.native}
        testID={own.testID ? `${own.testID}-stepper` : undefined}
      />
    </View>
  );
}

export interface OtpFieldProps {
  name?: string | null;
  value: Signal<string>;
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
        else own.value.set(e.value);
      }}
      class="flex-row items-center gap-3 self-start"
      groupClass="flex-row gap-2"
      cellClass="w-9 items-center justify-center rounded-(--radius-control) border border-input bg-background text-base text-center text-foreground focus:border-ring focus:outline-2 focus:outline-ring disabled:opacity-50"
      cellStyle={{ height: fieldHeight(), backgroundColor: fieldSurface().backgroundColor }}
      caretClass="h-5 w-0.5 rounded-full bg-foreground"
    />
  );
}
