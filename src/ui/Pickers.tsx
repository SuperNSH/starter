import { Calendar, DatePicker, TimeField } from "nsh/base";
import type { CalendarEntry, DatePickerProps, TimeFieldProps, TimeFieldSegmentEntry } from "nsh/base";
import { platform, split, Text, token, View } from "nsh";
import type { Accessor, JSX, Signal, StyleProp, TextStyle, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { PopupTriggerFrame, popupSurfaceProps } from "./Popups";

const CALENDAR_ITEM_CLASS =
  "size-8 items-center justify-center rounded-md text-xs text-popover-foreground hover:bg-accent focus:bg-accent selected:bg-primary selected:text-primary-foreground disabled:opacity-40";

const WEEKDAYS = [
  "ui.pickers.weekday.0",
  "ui.pickers.weekday.1",
  "ui.pickers.weekday.2",
  "ui.pickers.weekday.3",
  "ui.pickers.weekday.4",
  "ui.pickers.weekday.5",
  "ui.pickers.weekday.6",
] as const;

const MONTHS = [
  "ui.pickers.month.1",
  "ui.pickers.month.2",
  "ui.pickers.month.3",
  "ui.pickers.month.4",
  "ui.pickers.month.5",
  "ui.pickers.month.6",
  "ui.pickers.month.7",
  "ui.pickers.month.8",
  "ui.pickers.month.9",
  "ui.pickers.month.10",
  "ui.pickers.month.11",
  "ui.pickers.month.12",
] as const;

function rem(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}

function cellLabel(item: CalendarEntry): string {
  switch (item.kind) {
    case "previous":
      return "‹";
    case "next":
      return "›";
    case "weekday":
      return t(WEEKDAYS[rem(item.value, 7)]);
    case "monthToggle":
    case "month":
      return t(MONTHS[rem(item.value - 1, 12)]);
    default:
      return String(item.value);
  }
}

function cellView(item: CalendarEntry): JSX.Element {
  const square = item.kind === "day" || item.kind === "weekday" || item.kind === "previous" || item.kind === "next";
  const size: ViewStyle = square ? { width: 32, height: 32 } : { height: 32, minWidth: 56, paddingHorizontal: 8 };
  return (
    <View class="items-center justify-center" style={size}>
      <Text class="text-xs">{cellLabel(item)}</Text>
    </View>
  );
}

function calendarHeader(): ViewStyle {
  return { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8, paddingVertical: 6, gap: 8 };
}

function calendarBody(): ViewStyle {
  return { padding: 8, gap: 8 };
}

function calendarMonth(): ViewStyle {
  const text: TextStyle = { fontSize: 12, fontWeight: 500, color: token("muted-foreground") };
  return text as ViewStyle;
}

function calendarRow(): ViewStyle {
  return { flexDirection: "row", gap: 2 };
}

/** The date part of an ISO date-time, as a picker reports it. */
export function dateOf(value: string): string {
  return value.split("T")[0];
}

function picked(value: string | [string | null, string | null] | null): string | null {
  return typeof value === "string" && value.length > 0 ? dateOf(value) : null;
}

export interface CalendarOfProps {
  value: Signal<string | null>;
  onChange?: (next: string | null) => void;
  testID?: string;
}

export function CalendarOf(props: CalendarOfProps): JSX.Element {
  return (
    <Calendar
      value={props.value() ?? ""}
      onChange={(e) => {
        const next = picked(e.value);
        if (props.onChange) props.onChange(next);
        else props.value.set(next);
      }}
      testID={props.testID}
      headerStyle={calendarHeader()}
      bodyStyle={calendarBody()}
      monthStyle={calendarMonth()}
      rowStyle={calendarRow()}
      itemClass={CALENDAR_ITEM_CLASS}
      renderItem={cellView}
    />
  );
}

export interface StyledDatePickerProps extends Omit<DatePickerProps, "value" | "onChange" | "trigger"> {
  name?: string | null;
  cleanable?: boolean;
  value: Accessor<string | null>;
  onPick: (iso: string) => void;
  label: string;
}

const PICKER_OWN = ["name", "cleanable", "value", "onPick", "label"] as const;

export function StyledDatePicker(props: StyledDatePickerProps): JSX.Element {
  const [own, rest] = split(props, PICKER_OWN);
  const surface = popupSurfaceProps();
  const popupStyle: StyleProp<ViewStyle> = platform.desktop
    ? [surface.popupStyle, { width: 320, padding: 2 }]
    : [
        surface.popupStyle,
        {
          width: "100%",
          borderTopLeftRadius: token("radius"),
          borderTopRightRadius: token("radius"),
          borderBottomLeftRadius: 0,
          borderBottomRightRadius: 0,
          padding: 2,
          paddingBottom: 24,
        },
      ];
  return (
    <DatePicker
      {...rest}
      accessibilityLabel={own.name ?? undefined}
      cleanable={own.cleanable}
      value={own.value()}
      onChange={(e) => {
        const next = picked(e.value);
        if (next !== null) own.onPick(next);
      }}
      offset={4}
      popupClass={surface.popupClass}
      popupStyle={popupStyle}
      backdropStyle={surface.backdropStyle}
      contentStyle={{ flexDirection: "column", gap: 8 }}
      headerStyle={calendarHeader()}
      bodyStyle={calendarBody()}
      monthStyle={calendarMonth()}
      rowStyle={calendarRow()}
      itemClass={CALENDAR_ITEM_CLASS}
      renderItem={cellView}
      clearButtonClass="rounded-md px-2 py-1.5 text-xs hover:bg-accent disabled:opacity-50"
      presetsStyle={{ flexDirection: "column", gap: 4, paddingHorizontal: 8, paddingTop: 8 }}
      presetClass="rounded-md px-2 py-1.5 text-xs text-popover-foreground hover:bg-accent selected:font-medium"
      trigger={<PopupTriggerFrame summary={own.value() ? dateOf(own.value()!) : own.label} chevron />}
    />
  );
}

export interface DatePickerOfProps {
  name?: string | null;
  value: Signal<string | null>;
  onChange?: (next: string | null) => void;
  placeholder: string;
  testID?: string;
}

export function DatePickerOf(props: DatePickerOfProps): JSX.Element {
  return (
    <StyledDatePicker
      name={props.name}
      cleanable
      value={props.value}
      onPick={(iso) => {
        if (props.onChange) props.onChange(iso);
        else props.value.set(iso);
      }}
      label={props.placeholder}
      testID={props.testID}
    />
  );
}

export interface TimeFieldOfProps extends Omit<TimeFieldProps, "value" | "onChange" | "children"> {
  name?: string | null;
  value: Signal<string>;
  onChange?: (next: string) => void;
}

export function TimeFieldOf(props: TimeFieldOfProps): JSX.Element {
  return (
    <TimeField
      {...props}
      value={undefined}
      accessibilityLabel={props.name ?? undefined}
      precision="minute"
      hourCycle="h23"
      onChange={(e) => {
        if (props.onChange) props.onChange(e.value);
        else props.value.set(e.value);
      }}
      class="flex-row items-center gap-1 rounded-(--radius) border border-input bg-background px-2 transition-colors hover:bg-accent active:bg-accent"
      style={{ minHeight: 36 }}
      segmentClass="min-w-7 rounded-sm px-1 py-1.5 text-center text-sm text-popover-foreground hover:bg-accent focus:bg-accent selected:bg-primary selected:text-primary-foreground"
      separatorStyle={{ fontSize: 14, color: token("muted-foreground") }}
      renderSegment={(segment: TimeFieldSegmentEntry) => (
        <View class="px-1">
          <Text class="text-sm">{segment.label}</Text>
        </View>
      )}
    />
  );
}
