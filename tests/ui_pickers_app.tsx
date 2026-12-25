import { mount, signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import type { HourCycle } from "nsh/base";
import { NumberField } from "../src/ui/Number";
import { CalendarOf, DatePickerOf, TimeFieldOf } from "../src/ui/Pickers";
import { Stepper } from "../src/ui/Stepper";

function App(): JSX.Element {
  const seats = signal(2);
  const count = signal<number | null>(null);
  const due = signal<string | null>(null);
  const day = signal<string | null>("2026-12-19");
  const start = signal("--:--");
  const evening = signal("09:30");
  const cycle = signal<HourCycle>("h23");
  return (
    <View class="flex-1 flex-col gap-3 p-4">
      <View testID="primary-swatch" class="bg-primary w-2 h-2" />
      <Stepper name="Seats" value={seats()} min={0} max={3} onChange={(next) => seats.set(next)} testID="seats" />
      <Stepper name="Seats" value={seats()} min={0} max={3} onChange={(next) => seats.set(next)} testID="seats-drawn" native={false} />
      <Text>{`seats ${seats()}`}</Text>
      <NumberField name="Count" value={count} placeholder="Count" max={5} testID="count" />
      <Text>{`count ${count() ?? "none"}`}</Text>
      <DatePickerOf name="Due" value={due} placeholder="Pick a date" testID="due" />
      <DatePickerOf name="Due" value={due} placeholder="Pick a date" testID="due-drawn" native={false} />
      <Text>{`due ${due() ?? "none"}`}</Text>
      <CalendarOf value={day} testID="cal" />
      <Text>{`day ${day() ?? "none"}`}</Text>
      <TimeFieldOf name="Start" value={start} hourCycle="h23" testID="start" />
      <Text>{`start ${start()}`}</Text>
      <TimeFieldOf name="Evening" value={evening} hourCycle="h12" native={false} testID="evening" />
      <TimeFieldOf name="Evening" value={evening} native={false} testID="evening-user" />
      <TimeFieldOf name="Evening" value={evening} hourCycle="h12" testID="evening-native" />
      <Text>{`evening ${evening()}`}</Text>
      <TimeFieldOf name="Owned" value={evening} hourCycle={cycle()} onHourCycleChange={(next) => cycle.set(next)} native={false} testID="owned" />
      <Text>{`owned ${cycle()}`}</Text>
    </View>
  );
}

mount(App);
