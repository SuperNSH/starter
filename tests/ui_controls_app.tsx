import { mount, signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import { AccordionOf, CollapsibleSection } from "../src/ui/Collapse";
import { CarouselOf } from "../src/ui/Carousel";
import { checkBox, CheckboxRow, CheckboxTriState, RadioGroupControl, SwitchRow, switchThumb, switchTrack } from "../src/ui/Controls";
import { SliderControl, sliderThumb } from "../src/ui/Slider";
import { TextField } from "../src/ui/Field";
import { Badge } from "../src/ui/Layout";
import { LinkOut } from "../src/ui/Link";
import { NavRow } from "../src/ui/Nav";
import { NumberField } from "../src/ui/Number";
import { PaginationOf } from "../src/ui/Pagination";
import { CheckableMenuEntry, DropdownMenu } from "../src/ui/Popups";
import { choice, SelectField } from "../src/ui/Select";
import { TabBar, ToggleBar, ToggleControl } from "../src/ui/Tabs";
import { TreeOf, treeRow } from "../src/ui/Tree";

function App(): JSX.Element {
  const wifi = signal(true);
  const terms = signal(false);
  const picked = signal(0);
  const plan = signal("free");
  const volume = signal(20);
  const tab = signal(0);
  const bold = signal(false);
  const name = signal("");
  const color = signal<string | null>(null);
  const age = signal<number | null>(null);
  const page = signal(1);
  const expanded = signal(["src"]);
  const file = signal("src/a.ts");
  const slide = signal(0);
  const open = signal(["q1"]);
  const section = signal(false);
  const snap = signal(false);
  return (
    <View class="flex-1 flex-col gap-3 p-4">
      <SwitchRow label="Wi-Fi" name="Wi-Fi" checked={wifi} onChange={(v) => wifi.set(v)} testID="switch-wifi" />
      <Text testID="wifi">{wifi() ? "wifi on" : "wifi off"}</Text>
      <SwitchRow label="Wi-Fi drawn" checked={wifi} onChange={(v) => wifi.set(v)} native={false} testID="switch-drawn" />
      <View testID="switch-track" style={switchTrack(wifi())} />
      <View testID="switch-thumb" style={switchThumb(wifi())} />
      <View testID="primary-swatch" class="bg-primary w-2 h-2" />
      <CheckboxRow label="Accept terms" checked={terms} testID="check-terms" />
      <CheckboxRow label="Terms drawn" checked={terms} testID="check-drawn" />
      <View testID="check-box" style={checkBox(terms())} />
      <CheckboxTriState label="Select all" selected={picked} total={3} testID="check-all" />
      <View testID="pick-three" role="button" onPress={() => picked.set(3)}>
        <Text>Pick three</Text>
      </View>
      <View testID="pick-one" role="button" onPress={() => picked.set(1)}>
        <Text>Pick one</Text>
      </View>
      <Text testID="picked">{picked()}</Text>
      <RadioGroupControl options={["free", "pro"]} value={plan} testID="plan" />
      <SliderControl name="Volume" value={volume} min={0} max={100} testID="slider" />
      <SliderControl name="Volume drawn" value={volume} min={0} max={100} native={false} testID="slider-drawn" />
      <View testID="slider-thumb" style={sliderThumb()} />
      <Text testID="volume">{volume()}</Text>
      <TabBar selected={tab} labels={["One", "Two"]} onSelect={(i) => tab.set(i)} testID="tabs" />
      <ToggleBar>
        <ToggleControl pressed={bold} onChange={(v) => bold.set(v)} testID="bold">
          Bold
        </ToggleControl>
      </ToggleBar>
      <TextField value={name()} onChange={(text) => name.set(text)} placeholder="Name" testID="name" />
      <Text testID="name-mirror">{`mirror ${name()}`}</Text>
      <SelectField
        name="Color"
        items={[choice("red", "Red"), choice("blue", "Blue")]}
        value={color}
        onChange={(v) => color.set(v)}
        placeholder="Choose"
        testID="color"
      />
      <Text testID="color-mirror">{color() ?? "none"}</Text>
      <NumberField name="Age" value={age} onChange={(v) => age.set(v)} placeholder="Age" testID="age" />
      <Text testID="age-mirror">{`age ${age() ?? "none"}`}</Text>
      <PaginationOf page={page} totalPages={12} onSelect={(to) => page.set(to)} testID="pager" />
      <Text testID="page">{`page ${page()}`}</Text>
      <TreeOf
        items={[treeRow("src", "src", [treeRow("src/a.ts", "a.ts")]), treeRow("b.ts", "b.ts")]}
        expanded={expanded}
        selected={file}
        testID="tree"
      />
      <Text testID="file">{`file ${file()}`}</Text>
      <CarouselOf
        name="Slides"
        pages={[
          <Text testID="slide-0">Slide one</Text>,
          <Text testID="slide-1">Slide two</Text>,
        ]}
        page={slide}
        testID="carousel"
        class="h-40"
      />
      <AccordionOf
        entries={[
          { id: "q1", title: "First", content: "Answer one" },
          { id: "q2", title: "Second", content: "Answer two" },
        ]}
        value={open}
        testID="accordion"
      />
      <CollapsibleSection trigger="More" open={section}>
        <Text>Hidden content</Text>
      </CollapsibleSection>
      <LinkOut href="https://example.com" testID="link">
        Example
      </LinkOut>
      <DropdownMenu triggerLabel="Edit">
        <CheckableMenuEntry checked={snap} onChange={(v) => snap.set(v)}>
          Snap
        </CheckableMenuEntry>
      </DropdownMenu>
      <Text testID="snap">{snap() ? "snap on" : "snap off"}</Text>
      <Badge tone="success" testID="badge-success">
        Saved
      </Badge>
      <NavRow label="Home" selected testID="nav-home" onPress={() => {}} />
    </View>
  );
}

mount(App);
