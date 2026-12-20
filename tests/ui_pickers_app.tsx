import { mount, signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import { NumberField } from "../src/ui/Number";
import { CalendarOf, DatePickerOf, TimeFieldOf } from "../src/ui/Pickers";
import { Stepper } from "../src/ui/Stepper";

function App(): JSX.Element {
  const seats = signal(2);
  const count = signal<number | null>(null);
  const due = signal<string | null>(null);
  const day = signal<string | null>("2026-12-19");
  const start = signal("--:--");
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
      <TimeFieldOf name="Start" value={start} testID="start" />
      <Text>{`start ${start()}`}</Text>
    </View>
  );
}

mount(App);
