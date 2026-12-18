import { NumberInput, OtpInput } from "nsh/base";
import { split, Text, token } from "nsh";
import type { InputStyle, JSX, Signal } from "nsh";

const STEP_CLASS = "size-8 items-center justify-center rounded-md text-sm text-foreground hover:bg-accent active:bg-accent disabled:opacity-50";

export interface NumberFieldProps {
  name?: string | null;
  value: Signal<number | null>;
  onChange?: (next: number | null) => void;
  placeholder: string;
  min?: number;
  max?: number;
  testID?: string;
}

const NUMBER_OWN = ["name", "value", "onChange", "placeholder", "min", "max", "testID"] as const;

export function NumberField(props: NumberFieldProps): JSX.Element {
  const [own, rest] = split(props, NUMBER_OWN);
  const input: InputStyle = { height: 36, paddingHorizontal: 12, fontSize: 14, color: token("foreground") };
  return (
    <NumberInput
      {...rest}
      accessibilityLabel={own.name ?? undefined}
      testID={own.testID}
      value={own.value()}
      onChange={(e) => {
        if (own.onChange) own.onChange(e.value);
        else own.value.set(e.value);
      }}
      placeholder={own.placeholder}
      min={own.min ?? 0}
      max={own.max ?? 1_000_000}
      step={1}
      inputStyle={input}
      controlsStyle={{ flexDirection: "row", gap: 4 }}
      decrementButtonClass={STEP_CLASS}
      decrementButton={<Text class="text-sm text-foreground">−</Text>}
      incrementButtonClass={STEP_CLASS}
      incrementButton={<Text class="text-sm text-foreground">+</Text>}
    />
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
      groupClass="flex-row gap-2"
      cellClass="size-10 items-center justify-center rounded-md border border-input bg-background text-base text-center text-foreground focus:border-ring focus:outline-2 focus:outline-ring disabled:opacity-50"
      caretClass="h-5 w-0.5 rounded-full bg-foreground"
    />
  );
}
