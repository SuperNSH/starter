import { signal, View } from "nsh";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { AlertDialog } from "nsh/base";
import { DISMISSIBLE } from "../../ui/Dialog";
import { platform, token } from "nsh";
import { NativeColorWell, NativeDatePicker, NativeProgress, NativeSearchField, NativeSlider, NativeSpinner, NativeStepper, NativeTextField } from "starter-native";
import { Button } from "../../ui/Button";
import { ColorPickerOf } from "../../ui/Color";
import { ProgressControl, ProgressIndeterminate } from "../../ui/Controls";
import { SliderControl } from "../../ui/Slider";
import { NumberField } from "../../ui/Number";
import { CalendarOf, DatePickerOf, TimeFieldOf } from "../../ui/Pickers";
import { clockOfMs, clockText, msOfClock, parseClock, userHourCycle } from "../../ui/DateTime/dates";
import { Segmented } from "../../ui/Segmented";
import type { HourCycle } from "nsh/base";
import { TextField } from "../../ui/Field";
import { Body } from "../../ui/Text";
import { Compare } from "./compare";
import { hslOf } from "./dates";
import { isoOf, msOfDay, todayIso } from "./dates";

export function TextCompare(): JSX.Element {
  const name = signal("");
  const query = signal("");
  const placeholder = t("native_vs_app.display_name");
  const app = (
    <View class="flex-col gap-3">
      <TextField value={name()} onChange={(text) => name.set(text)} placeholder={placeholder} />
      <TextField value={query()} onChange={(text) => query.set(text)} placeholder={t("native_vs_app.search")} />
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
      advice={t("native_vs_app.text_and_search_fields.advice")}
      app={app}
      native={native}
      readout={() => t("native_vs_app.readout.name_search", { name: JSON.stringify(name()), query: JSON.stringify(query()) })}
    />
  );
}

export function SliderCompare(): JSX.Element {
  const volume = signal(40);
  const app = (
    <View class="flex-col gap-3">
      <SliderControl native={false} value={volume} min={0} max={100} />
      <ProgressControl value={volume()} />
      <ProgressIndeterminate />
    </View>
  );
  const native = () => (
    <View class="flex-col gap-3">
      <NativeSlider tint={token("primary")} value={volume()} min={0} max={100} onChange={(e) => volume.set(e.value)} />
      <NativeProgress tint={token("primary")} value={volume() / 100} />
      <NativeSpinner tint={token("primary")} />
    </View>
  );
  return (
    <Compare
      starter="slider"
      id="slider"
      title={t("native_vs_app.slider_progress_and_activity.title")}
      android
      advice={t("native_vs_app.slider_progress_and_activity.advice")}
      app={app}
      native={native}
      readout={() => t("native_vs_app.readout.volume", { value: String(Math.round(volume())) })}
    />
  );
}

export function StepperCompare(): JSX.Element {
  const seats = signal<number | null>(2);
  const app = <NumberField native={false} name={t("native_vs_app.seats.label")} value={seats} placeholder={t("native_vs_app.seats.label")} />;
  const native = () => (
    <View class="flex-row items-center gap-3">
      <Body>{t("native_vs_app.seats.unit", { n: String(seats() ?? 0) })}</Body>
      <NativeStepper tint={token("primary")} value={seats() ?? 0} min={0} max={20} step={1} onChange={(e) => seats.set(e.value)} />
    </View>
  );
  return (
    <Compare
      starter="stepper"
      id="stepper"
      title={t("native_vs_app.stepper.title")}
      advice={t("native_vs_app.stepper.advice")}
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
      advice={t("native_vs_app.date_picker.advice")}
      app={<DatePickerOf native={false} name={t("native_vs_app.due_date")} value={day} onChange={(next) => day.set(next)} placeholder={t("native_vs_app.pick_date")} />}
      native={() => <NativeDatePicker tint={token("primary")} look="compact" value={msOfDay(day())} onChange={(e) => day.set(isoOf(e.value))} />}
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
      <TimeFieldOf native={false} hourCycle={cycle()} name={t("native_vs_app.start_time")} value={time} testID="time-app" />
    </View>
  );
  return (
    <Compare
      starter="time"
      id="time"
      title={t("native_vs_app.time_picker.title")}
      advice={t("native_vs_app.time_picker.advice")}
      app={app}
      native={() => <NativeDatePicker tint={token("primary")} look="time" hourCycle={cycle()} value={msOfClock(clock())} onChange={(e) => time.set(clockText(clockOfMs(e.value)))} />}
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
      advice={t("native_vs_app.calendar.advice")}
      app={<CalendarOf value={day} onChange={(next) => day.set(next)} />}
      native={() => <NativeDatePicker style={platform.os === "ios" ? { height: 360 } : undefined} tint={token("primary")} look="calendar" value={msOfDay(day())} onChange={(e) => day.set(isoOf(e.value))} />}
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
      advice={t("native_vs_app.color.advice")}
      app={<ColorPickerOf native={false} value={tint} />}
      native={() => <NativeColorWell value={tint()} onChange={(e) => tint.set(e.color)} />}
      readout={() => {
        const hsl = hslOf(tint());
        return t("native_vs_app.readout.color", { h: Math.round(hsl.h), s: Math.round(hsl.s), l: Math.round(hsl.l) });
      }}
    />
  );
}

type Role = "default" | "cancel" | "destructive";

function ask(title: string, description: string, choices: string[], destructive: string | null, sheet: boolean, answer: Signal<string>): void {
  const cancel = t("native_vs_app.cancel");
  const actions: { id: string; label: string; role: Role }[] = choices.map((label) => ({ id: label, label, role: "default" }));
  if (destructive !== null) actions.push({ id: destructive, label: destructive, role: "destructive" });
  actions.push({ id: "cancel", label: cancel, role: "cancel" });
  AlertDialog.show({ ...DISMISSIBLE, title, description, actions, presentation: sheet ? "actionSheet" : "alert" }).then(
    (result) => answer.set(result.action && result.action !== "cancel" ? result.action : cancel),
    () => answer.set(cancel),
  );
}

export function AlertsCompare(props: { openAlert: Signal<boolean>; openDialog: Signal<boolean>; openSheet: Signal<boolean>; openActions: Signal<boolean> }): JSX.Element {
  const answer = signal(t("native_vs_app.none"));
  const app = (
    <View class="flex-row flex-wrap gap-2">
      <Button testID="alert-app" variant="outline" size="medium" onPress={() => props.openAlert.set(true)}>
        {t("native_vs_app.alert.button")}
      </Button>
      <Button testID="dialog-app" variant="outline" size="medium" onPress={() => props.openDialog.set(true)}>
        {t("native_vs_app.dialog.button")}
      </Button>
      <Button testID="sheet-app" variant="outline" size="medium" onPress={() => props.openSheet.set(true)}>
        {t("native_vs_app.sheet.button")}
      </Button>
      <Button testID="actions-app" variant="outline" size="medium" onPress={() => props.openActions.set(true)}>
        {t("native_vs_app.action_sheet.button")}
      </Button>
    </View>
  );
  const native = () => (
    <View class="flex-row flex-wrap gap-2">
      <Button
        variant="outline"
        size="medium"
        onPress={() => ask(t("native_vs_app.dialog.title"), t("native_vs_app.dialog.body"), [t("native_vs_app.save")], t("native_vs_app.discard"), false, answer)}
      >
        {t("native_vs_app.alert.button")}
      </Button>
      <Button
        variant="outline"
        size="medium"
        onPress={() =>
          ask(
            t("native_vs_app.alert.share_title"),
            t("native_vs_app.alert.share_message"),
            [t("native_vs_app.mail"), t("native_vs_app.messages"), t("native_vs_app.copy_link")],
            null,
            true,
            answer,
          )
        }
      >
        {t("native_vs_app.action_sheet.button")}
      </Button>
    </View>
  );
  return (
    <Compare
      starter="actionSheet"
      id="alerts"
      title={t("native_vs_app.dialogs_and_sheets.title")}
      advice={t("native_vs_app.dialogs_and_sheets.advice")}
      app={app}
      systemHere={true}
      native={native}
      readout={() => t("native_vs_app.readout.answer", { value: answer() })}
    />
  );
}
