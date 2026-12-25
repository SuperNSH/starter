import { Image, mount, platform, signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import photo from "../assets/canvas/photo.png";
import { BirthDatePicker } from "../src/showcase/forms/birth_date";
import { ShellRoot } from "../src/ui/Glass";
import { DropdownMenu, MenuEntry } from "../src/ui/Popups";
import { choice, ComboboxField, SelectField } from "../src/ui/Select";

const PLANS = [choice("free", "Free"), choice("pro", "Pro"), { ...choice("team", "Team"), disabled: true }];
const FOOD = [
  { ...choice("apple", "Apple"), group: "Fruit" },
  { ...choice("kiwi", "Kiwi"), group: "Fruit" },
  { ...choice("leek", "Leek"), group: "Vegetables" },
];

function App(): JSX.Element {
  const plan = signal<string | null>("pro");
  const drawn = signal<string | null>("pro");
  const food = signal<string | null>(null);
  const drawnFood = signal<string | null>("kiwi");
  const searched = signal<string | null>(null);
  const tags = signal<string[]>([]);
  const day = signal<string | null>("2026-12-24");
  const action = signal("none");
  return (
    <ShellRoot pace={() => 0} material={() => "glass"} class="flex-1">
      <Image src={photo} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, objectFit: "cover" }} />
      <View class="gap-3 p-4 pt-20 max-w-[420px]">
        <SelectField testID="plan" name="Plan" placeholder="Choose" items={PLANS} value={plan} />
        <SelectField testID="drawn" native={false} name="Drawn" placeholder="Choose" items={PLANS} value={drawn} />
        <SelectField testID="food" name="Food" placeholder="Pick one" items={FOOD} value={food} />
        <SelectField testID="drawn-food" native={false} name="Drawn food" placeholder="Pick one" items={FOOD} value={drawnFood} />
        <SelectField testID="off" name="Off" placeholder="Not now" items={PLANS} value={signal<string | null>(null)} disabled />
        <SelectField testID="searched" searchable name="Searched" placeholder="Search" items={FOOD} value={searched} />
        <ComboboxField testID="tags" name="Tags" multiple placeholder="Add tags" items={FOOD} value={tags} />
        <BirthDatePicker name="birth" value={day} onPick={(iso) => day.set(iso)} />
        <DropdownMenu triggerLabel="Actions">
          <MenuEntry onSelect={() => action.set("rename")}>Rename</MenuEntry>
          <MenuEntry onSelect={() => action.set("copy")}>Copy</MenuEntry>
        </DropdownMenu>
        <Text testID="os" class="text-foreground">{platform.os}</Text>
        <Text class="text-foreground">{`plan ${plan()} · drawn ${drawn()} · food ${food()} · searched ${searched()} · action ${action()} · day ${day()}`}</Text>
      </View>
    </ShellRoot>
  );
}

mount(App);
