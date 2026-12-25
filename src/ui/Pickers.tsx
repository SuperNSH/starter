import { signal, token, View } from "nsh";
import type { HourCycle, TimeFieldProps } from "nsh/base";
import type { Accessor, JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { NativeDatePicker } from "starter-native";
import { clampClock, clockOfMs, clockText, dayTitle, hour12, isoOfMs, msOfClock, noonUtc, parseClock, userHourCycle } from "./DateTime/dates";
import type { Clock } from "./DateTime/dates";
import { MonthCalendar } from "./DateTime/Month";
import { PillPopover } from "./DateTime/Pill";
import { WheelColon, WheelColumn, WheelPair } from "./DateTime/Wheel";
import { nativeFor } from "./Mix";
import { Segmented } from "./Segmented";
import * as design from "./Design";

export interface CalendarOfProps {
  value: Signal<string | null>;
  onChange?: (next: string | null) => void;
  isDisabled?: (iso: string) => boolean;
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
      isDisabled={props.isDisabled}
      testID={props.testID}
    />
  );
}

export interface DatePickerOfProps {
  name?: string | null;
  value: Accessor<string | null>;
  onChange?: (next: string | null) => void;
  placeholder: string;
  testID?: string;
  native?: boolean;
}

export function DatePickerOf(props: DatePickerOfProps): JSX.Element {
  const open = signal(false);
  const write = (iso: string) => {
    if (props.onChange) props.onChange(iso);
    else (props.value as Signal<string | null>).set(iso);
  };
  return (
    <If
      when={(props.native ?? true) && nativeFor("date") && props.value() !== null}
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
              open.set(false);
              write(iso);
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

const HOURS_12 = ["12", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"] as const;

function period(hour: number): string {
  return hour < 12 ? t("ui.pickers.am") : t("ui.pickers.pm");
}

export function clockTitle(clock: Clock, cycle: HourCycle): string {
  if (cycle === "h23") return clockText(clock);
  return t("ui.pickers.clock_12", { time: `${hour12(clock.hour)}:${String(clock.minute).padStart(2, "0")}`, period: period(clock.hour) });
}

export interface TimeFieldOfProps extends Omit<TimeFieldProps, "value" | "onChange" | "children"> {
  name?: string | null;
  value: Accessor<string>;
  onChange?: (next: string) => void;
  onHourCycleChange?: (next: HourCycle) => void;
  native?: boolean;
}

export function TimeFieldOf(props: TimeFieldOfProps): JSX.Element {
  const open = signal(false);
  const clock = () => parseClock(props.value()) ?? { hour: 0, minute: 0 };
  const write = (hour: number, minute: number) => {
    const next = clampClock(clockText({ hour, minute }), props.min, props.max);
    if (props.onChange) props.onChange(next);
    else (props.value as Signal<string>).set(next);
  };
  const part = (name: string) => (props.testID ? `${props.testID}-${name}` : undefined);
  const pickedCycle = signal<HourCycle | null>(null);
  const cycle = (): HourCycle => pickedCycle() ?? props.hourCycle ?? userHourCycle();
  const cycles = () => [
    { value: "h12", label: t("ui.pickers.h12"), testID: part("cycle-h12") },
    { value: "h23", label: t("ui.pickers.h23"), testID: part("cycle-h23") },
  ];
  const pickCycle = (next: HourCycle) => {
    if (props.onHourCycleChange) props.onHourCycleChange(next);
    else pickedCycle.set(next);
  };
  const afternoon = () => (clock().hour >= 12 ? 12 : 0);
  const native = () => (
    <View class="flex-row" style={{ opacity: props.disabled ? design.opacity.disabled : 1, pointerEvents: props.disabled ? "none" : "auto" }}>
      <NativeDatePicker
        look="time"
        hourCycle={cycle()}
        tint={token("primary")}
        label={props.name ?? t("ui.pickers.no_time")}
        value={msOfClock(clock())}
        accessibilityState={{ disabled: props.disabled }}
        onChange={(e) => {
          if (props.disabled) return;
          const next = clockOfMs(e.value);
          write(next.hour, next.minute);
        }}
        testID={props.testID}
      />
    </View>
  );
  const drawn = () => (
    <PillPopover
      label={parseClock(props.value()) ? clockTitle(clock(), cycle()) : t("ui.pickers.no_time")}
      name={props.name ?? t("ui.pickers.no_time")}
      open={open}
      onOpenChange={(next) => open.set(next)}
      disabled={props.disabled}
      testID={props.testID}
    >
      <Segmented options={cycles()} selected={cycle} onSelect={(next) => pickCycle(next as HourCycle)} class="self-center mb-3" testID={part("cycle")} />
      <WheelPair>
        <If
          when={cycle() === "h12"}
          else={<WheelColumn count={24} value={clock().hour} onPick={(hour) => write(hour, clock().minute)} name={(n) => t("ui.pickers.hour", { n })} testID={part("hour")} />}
        >
          <WheelColumn labels={HOURS_12} value={clock().hour % 12} onPick={(at) => write(at + afternoon(), clock().minute)} name={(n) => t("ui.pickers.hour", { n })} testID={part("hour")} />
        </If>
        <WheelColon />
        <WheelColumn count={60} value={clock().minute} onPick={(minute) => write(clock().hour, minute)} name={(n) => t("ui.pickers.minute", { n })} testID={part("minute")} />
        <If when={cycle() === "h12"}>
          <WheelColumn labels={[t("ui.pickers.am"), t("ui.pickers.pm")]} value={afternoon() / 12} onPick={(at) => write((clock().hour % 12) + at * 12, clock().minute)} name={(text) => text} testID={part("period")} />
        </If>
      </WheelPair>
    </PillPopover>
  );
  return (
    <If when={(props.native ?? true) && nativeFor("time") && parseClock(props.value()) !== null && !open()} else={drawn()}>
      {() => native()}
    </If>
  );
}
