import { NumberInput, OtpInput } from "nsh/base";
import { platform, split, token, View } from "nsh";
import type { InputStyle, JSX, Signal, ViewStyle } from "nsh";
import { Stepper } from "./Stepper";

const HIDDEN: ViewStyle = { display: "none" };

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
  const input = (): InputStyle => ({
    height: platform.desktop ? 32 : 44,
    paddingHorizontal: 12,
    fontSize: platform.desktop ? 14 : 17,
    color: token("foreground"),
    borderRadius: token("radius"),
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: token("input"),
    backgroundColor: token("background"),
    placeholderColor: token("muted-foreground"),
  });
  return (
    <View class="flex-row items-center" style={{ gap: 12 }}>
      <NumberInput
        {...rest}
        class="flex-1"
        accessibilityLabel={own.name ?? undefined}
        testID={own.testID}
        value={own.value()}
        onChange={(e) => report(e.value)}
        placeholder={own.placeholder}
        min={min()}
        max={max()}
        step={1}
        inputStyle={input()}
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
      groupClass="flex-row gap-2"
      cellClass="size-10 items-center justify-center rounded-md border border-input bg-background text-base text-center text-foreground focus:border-ring focus:outline-2 focus:outline-ring disabled:opacity-50"
      caretClass="h-5 w-0.5 rounded-full bg-foreground"
    />
  );
}
