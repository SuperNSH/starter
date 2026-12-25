import { platform, signal, token, View } from "nsh";
import type { Accessor, JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { NativeColorWell, NativeDatePicker, NativeProgress, NativeSearchField, NativeSlider, NativeSpinner, NativeStepper, NativeTextField } from "starter-native";
import { ColorPickerOf } from "../../ui/Color";
import { ProgressControl, ProgressIndeterminate } from "../../ui/Controls";
import { SliderControl } from "../../ui/Slider";
import { NumberField } from "../../ui/Number";
import { CalendarOf, DatePickerOf, TimeFieldOf } from "../../ui/Pickers";
import { clockOfMs, clockText, msOfClock, parseClock, userHourCycle } from "../../ui/DateTime/dates";
import { Segmented } from "../../ui/Segmented";
import type { HourCycle } from "nsh/base";
import { SearchField, TextField } from "../../ui/Field";
import { Body } from "../../ui/Text";
import * as design from "../../ui/Design";
import { Compare } from "./compare";
import { hslOf, isoOf, msOfDay, todayIso } from "./dates";

export function TextCompare(): JSX.Element {
  const name = signal("");
  const query = signal("");
  const placeholder = t("native_vs_app.display_name");
  const app = (
    <View class="flex-col gap-3">
      <TextField value={name()} onChange={(text) => name.set(text)} placeholder={placeholder} />
      <SearchField value={query()} onChange={(text) => query.set(text)} placeholder={t("native_vs_app.search")} />
    </View>
  );
  const native = () => (
    <View class="flex-col gap-3">
      <NativeTextField tint={token("primary")} value={name()} placeholder={placeholder} onChange={(e) => name.set(e.text)} />
      <NativeSearchField tint={token("primary")} value={query()} placeholder={t("native_vs_app.search")} onChange={(e) => query.set(e.text)} />
    </View>
  );
  return (
    <Compare
      starter="app"
      id="fields"
      title={t("native_vs_app.text_and_search_fields.title")}
      android
      app={app}
      native={native}
      readout={() => t("native_vs_app.readout.name_search", { name: JSON.stringify(name()), query: JSON.stringify(query()) })}
    />
  );
}

export function SliderCompare(props: { volume: Signal<number> }): JSX.Element {
  return (
    <Compare
      starter="slider"
      id="slider"
      title={t("native_vs_app.slider.title")}
      android
      app={<SliderControl native={false} name={t("native_vs_app.slider.title")} value={props.volume} min={0} max={100} />}
      native={() => <NativeSlider tint={token("primary")} label={t("native_vs_app.slider.title")} value={props.volume()} min={0} max={100} onChange={(e) => props.volume.set(e.value)} />}
      readout={() => t("native_vs_app.readout.volume", { value: String(Math.round(props.volume())) })}
    />
  );
}

export function ProgressCompare(props: { volume: Accessor<number> }): JSX.Element {
  const app = (
    <View class="flex-col gap-3">
      <ProgressControl value={props.volume()} />
      <ProgressIndeterminate />
    </View>
  );
  const native = () => (
    <View class="flex-col gap-3">
      <NativeProgress tint={token("primary")} value={props.volume() / 100} />
      <NativeSpinner tint={token("primary")} />
    </View>
  );
  return (
    <Compare
      starter="app"
      id="progress"
      title={t("native_vs_app.progress.title")}
      android
      app={app}
      native={native}
      readout={() => t("native_vs_app.readout.volume", { value: String(Math.round(props.volume())) })}
    />
  );
}

const SEATS = { min: 0, max: 20 };

export function StepperCompare(): JSX.Element {
  const seats = signal<number | null>(2);
  const app = <NumberField native={false} name={t("native_vs_app.seats.label")} value={seats} min={SEATS.min} max={SEATS.max} placeholder={t("native_vs_app.seats.label")} />;
  const native = () => (
    <View class="flex-row items-center gap-3">
      <Body>{t("native_vs_app.seats.unit", { n: String(seats() ?? 0) })}</Body>
      <NativeStepper tint={token("primary")} label={t("native_vs_app.seats.label")} value={seats() ?? 0} min={SEATS.min} max={SEATS.max} step={1} onChange={(e) => seats.set(e.value)} />
    </View>
  );
  return (
    <Compare
      starter="stepper"
      id="stepper"
      title={t("native_vs_app.stepper.title")}
      app={app}
      native={native}
      readout={() => t("native_vs_app.readout.seats", { value: String(seats()) })}
    />
  );
}

export function DateCompare(): JSX.Element {
  const day = signal<string | null>(todayIso());
  return (
    <Compare
      starter="date"
      id="date"
      title={t("native_vs_app.date_picker.title")}
      app={<DatePickerOf native={false} name={t("native_vs_app.due_date")} value={day} onChange={(next) => day.set(next)} placeholder={t("native_vs_app.pick_date")} />}
      native={() => <NativeDatePicker tint={token("primary")} label={t("native_vs_app.due_date")} look="compact" value={msOfDay(day())} onChange={(e) => day.set(isoOf(e.value))} />}
      readout={() => t("native_vs_app.readout.date", { value: String(day()) })}
    />
  );
}

export function TimeCompare(): JSX.Element {
  const time = signal("09:30");
  const cycle = signal<HourCycle>(userHourCycle());
  const clock = () => parseClock(time()) ?? { hour: 9, minute: 30 };
  const cycles = [
    { value: "h12", label: t("native_vs_app.time_picker.h12"), testID: "time-cycle-h12" },
    { value: "h23", label: t("native_vs_app.time_picker.h23"), testID: "time-cycle-h23" },
  ];
  const app = (
    <View class="flex-col items-start gap-3">
      <Segmented native={false} options={cycles} selected={cycle} onSelect={(next) => cycle.set(next as HourCycle)} testID="time-cycle" />
      <TimeFieldOf native={false} hourCycle={cycle()} onHourCycleChange={(next) => cycle.set(next)} name={t("native_vs_app.start_time")} value={time} testID="time-app" />
    </View>
  );
  return (
    <Compare
      starter="time"
      id="time"
      title={t("native_vs_app.time_picker.title")}
      app={app}
      native={() => <NativeDatePicker tint={token("primary")} label={t("native_vs_app.start_time")} look="time" hourCycle={cycle()} value={msOfClock(clock())} onChange={(e) => time.set(clockText(clockOfMs(e.value)))} />}
      readout={() => t("native_vs_app.readout.time", { value: time() })}
    />
  );
}

export function CalendarCompare(): JSX.Element {
  const day = signal<string | null>(todayIso());
  return (
    <Compare
      starter="app"
      id="calendar"
      title={t("native_vs_app.calendar.title")}
      app={<CalendarOf value={day} onChange={(next) => day.set(next)} />}
      native={() => <NativeDatePicker style={platform.os === "ios" ? { height: 360 } : undefined} tint={token("primary")} label={t("native_vs_app.calendar.title")} look="calendar" value={msOfDay(day())} onChange={(e) => day.set(isoOf(e.value))} />}
      readout={() => t("native_vs_app.readout.date", { value: String(day()) })}
    />
  );
}

export function ColorCompare(): JSX.Element {
  const tint = signal<string>(token("primary"));
  return (
    <Compare
      starter="color"
      id="color"
      title={t("native_vs_app.color.title")}
      app={
        <View class="w-full" testID="color-app" style={{ maxWidth: design.layout.fieldMax }}>
          <ColorPickerOf native={false} value={tint} />
        </View>
      }
      native={() => <NativeColorWell label={t("native_vs_app.color.title")} value={tint()} onChange={(e) => tint.set(e.color)} />}
      readout={() => {
        const hsl = hslOf(tint());
        return t("native_vs_app.readout.color", { h: Math.round(hsl.h), s: Math.round(hsl.s), l: Math.round(hsl.l) });
      }}
    />
  );
}
