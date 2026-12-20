import { signal, token, View } from "nsh";
import type { TimeFieldProps } from "nsh/base";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { NativeDatePicker } from "starter-native";
import { clampClock, clockText, dayTitle, isoOfMs, noonUtc, parseClock } from "./DateTime/dates";
import { MonthCalendar } from "./DateTime/Month";
import { PillPopover } from "./DateTime/Pill";
import { WheelColumn, WheelPair } from "./DateTime/Wheel";
import { nativeFor } from "./Mix";

export interface CalendarOfProps {
  value: Signal<string | null>;
  onChange?: (next: string | null) => void;
  testID?: string;
}

export function CalendarOf(props: CalendarOfProps): JSX.Element {
  return (
    <MonthCalendar
      value={props.value}
      onPick={(iso) => {
        if (props.onChange) props.onChange(iso);
        else props.value.set(iso);
      }}
      testID={props.testID}
    />
  );
}

export interface DatePickerOfProps {
  name?: string | null;
  value: Signal<string | null>;
  onChange?: (next: string | null) => void;
  placeholder: string;
  testID?: string;
  native?: boolean;
}

export function DatePickerOf(props: DatePickerOfProps): JSX.Element {
  const open = signal(false);
  const write = (iso: string) => {
    if (props.onChange) props.onChange(iso);
    else props.value.set(iso);
  };
  return (
    <If
      when={(props.native ?? true) && nativeFor("date")}
      else={
        <PillPopover
          label={props.value() ? dayTitle(props.value() ?? "") : props.placeholder}
          name={props.name ?? props.placeholder}
          open={open}
          onOpenChange={(next) => open.set(next)}
          testID={props.testID}
        >
          <MonthCalendar
            value={props.value}
            onPick={(iso) => {
              write(iso);
              open.set(false);
            }}
            testID={props.testID ? `${props.testID}-calendar` : undefined}
          />
        </PillPopover>
      }
    >
      {() => (
        <View class="flex-row">
          <NativeDatePicker
            look="compact"
            tint={token("primary")}
            label={props.name ?? props.placeholder}
            value={noonUtc(props.value())}
            onChange={(e) => write(isoOfMs(e.value))}
            testID={props.testID}
          />
        </View>
      )}
    </If>
  );
}

export interface TimeFieldOfProps extends Omit<TimeFieldProps, "value" | "onChange" | "children"> {
  name?: string | null;
  value: Signal<string>;
  onChange?: (next: string) => void;
}

export function TimeFieldOf(props: TimeFieldOfProps): JSX.Element {
  const open = signal(false);
  const clock = () => parseClock(props.value()) ?? { hour: 0, minute: 0 };
  const write = (hour: number, minute: number) => {
    const next = clampClock(clockText({ hour, minute }), props.min, props.max);
    if (props.onChange) props.onChange(next);
    else props.value.set(next);
  };
  const part = (name: string) => (props.testID ? `${props.testID}-${name}` : undefined);
  return (
    <PillPopover
      label={parseClock(props.value()) ? clockText(clock()) : t("ui.pickers.no_time")}
      name={props.name ?? t("ui.pickers.no_time")}
      open={open}
      onOpenChange={(next) => open.set(next)}
      disabled={props.disabled}
      testID={props.testID}
    >
      <WheelPair>
        <WheelColumn count={24} value={clock().hour} onPick={(hour) => write(hour, clock().minute)} name={(n) => t("ui.pickers.hour", { n })} testID={part("hour")} />
        <WheelColumn count={60} value={clock().minute} onPick={(minute) => write(clock().hour, minute)} name={(n) => t("ui.pickers.minute", { n })} testID={part("minute")} />
      </WheelPair>
    </PillPopover>
  );
}
