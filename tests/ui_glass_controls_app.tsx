import { mount, signal, Text } from "nsh";
import type { JSX } from "nsh";
import { MultilineField, SearchField, TextField } from "../src/ui/Field";
import { ShellRoot } from "../src/ui/Glass";
import { Segmented } from "../src/ui/Segmented";
import { choice, SelectField } from "../src/ui/Select";
import { TabBar } from "../src/ui/Tabs";

const RANGES = [
  { value: "day", label: "Day", testID: "seg-day" },
  { value: "week", label: "Week", testID: "seg-week" },
  { value: "month", label: "Month", testID: "seg-month", disabled: true },
];

function App(): JSX.Element {
  const range = signal("day");
  const drawnRange = signal("day");
  const tab = signal(0);
  const plan = signal<string | null>(null);
  const drawnPlan = signal<string | null>(null);
  const name = signal("");
  const query = signal("");
  const notes = signal("");
  return (
    <ShellRoot pace={() => 0} material={() => "glass"} class="flex-1 gap-3 p-4">
      <Segmented testID="seg" accessibilityLabel="Range" options={RANGES} selected={() => range()} onSelect={(value) => range.set(value)} />
      <Text>{`range ${range()}`}</Text>
      <Segmented
        testID="seg-drawn"
        accessibilityLabel="Drawn range"
        native={false}
        options={RANGES.map((option) => ({ ...option, testID: `drawn-${option.testID}` }))}
        selected={() => drawnRange()}
        onSelect={(value) => drawnRange.set(value)}
      />
      <Text>{`drawn range ${drawnRange()}`}</Text>
      <TabBar testID="tabs" selected={tab} labels={["One", "Two", "Three"]} onSelect={(at) => tab.set(at)} />
      <Text>{`tab ${tab()}`}</Text>
      <SelectField testID="plan" name="Plan" placeholder="Choose" items={[choice("free", "Free"), choice("pro", "Pro")]} value={plan} />
      <Text>{`plan ${plan() ?? "none"}`}</Text>
      <SelectField testID="plan-drawn" native={false} name="Drawn plan" placeholder="Pick" items={[choice("free", "Free"), choice("pro", "Pro")]} value={drawnPlan} />
      <Text>{`drawn plan ${drawnPlan() ?? "none"}`}</Text>
      <TextField testID="name" placeholder="Name" value={name()} onChange={(text) => name.set(text)} />
      <SearchField testID="find" placeholder="Search" value={query()} onChange={(text) => query.set(text)} />
      <MultilineField testID="notes" placeholder="Notes" value={notes()} onChange={(text) => notes.set(text)} />
      <Text>{`query ${query()}`}</Text>
    </ShellRoot>
  );
}

mount(App);
