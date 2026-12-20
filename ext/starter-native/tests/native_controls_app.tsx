import { mount, signal, Text, View } from "nsh";
import { Window } from "nsh/desktop";
import {
  NativeButton,
  NativeCheckbox,
  NativeColorWell,
  NativeDatePicker,
  NativeGlassBar,
  NativeGlassButton,
  NativeIconButton,
  NativePopup,
  NativeProgress,
  NativeRadioGroup,
  NativeSearchField,
  NativeSegmented,
  NativeSlider,
  NativeStepper,
  NativeSwitch,
  NativeTabs,
  NativeTextField,
} from "starter-native";

function Scene() {
  const wifi = signal(true);
  const notify = signal(false);
  const size = signal(0);
  const range = signal(0);
  const colour = signal(0);
  const view = signal(0);
  const count = signal(2);
  const volume = signal(0.25);
  const due = signal(0);
  const accent = signal("");
  const name = signal("");
  const find = signal("");
  const saved = signal(0);
  const sidebar = signal(0);
  const action = signal(-1);
  return (
    <View style={{ flex: 1, paddingTop: 40, gap: 10 }}>
      <NativeSwitch on={wifi()} label="Wi-Fi" onChange={(e) => wifi.set(e.on)} />
      <Text>{`wifi: ${wifi()}`}</Text>
      <NativeCheckbox title="Notify" on={notify()} onChange={(e) => notify.set(e.on)} />
      <Text>{`notify: ${notify()}`}</Text>
      <NativeRadioGroup items={["Small", "Large"]} selected={size()} label="Size" onChange={(e) => size.set(e.index)} />
      <Text>{`size: ${size()}`}</Text>
      <NativeSegmented items={["Day", "Week"]} selected={range()} label="Range" onChange={(e) => range.set(e.index)} />
      <Text>{`range: ${range()}`}</Text>
      <NativePopup items={["Red", "Green"]} selected={colour()} label="Colour" onChange={(e) => colour.set(e.index)} />
      <Text>{`colour: ${colour()}`}</Text>
      <NativePopup items={["Red", "Green"]} selected={colour()} label="Wide colour" style={{ width: 320 }} />
      <NativeTabs items={["One", "Two"]} bodies={["First", "Second"]} selected={view()} label="Views" onChange={(e) => view.set(e.index)} />
      <Text>{`view: ${view()}`}</Text>
      <NativeStepper value={count()} min={0} max={10} step={1} label="Count" onChange={(e) => count.set(e.value)} />
      <Text>{`count: ${count()}`}</Text>
      <NativeSlider value={volume()} label="Volume" onChange={(e) => volume.set(e.value)} />
      <Text>{`volume: ${volume()}`}</Text>
      <NativeProgress value={0.25} label="Upload" />
      <NativeDatePicker value={due()} label="Due" onChange={(e) => due.set(e.value)} />
      <Text>{`due: ${due()}`}</Text>
      <NativeColorWell label="Accent" onChange={(e) => accent.set(e.color)} />
      <Text>{`accent: ${accent()}`}</Text>
      <NativeTextField value={name()} placeholder="Your name" label="Name" onChange={(e) => name.set(e.text)} />
      <Text>{`name: ${name()}`}</Text>
      <NativeSearchField value={find()} placeholder="Search" label="Find" onChange={(e) => find.set(e.text)} />
      <Text>{`find: ${find()}`}</Text>
      <NativeGlassButton title="Save" symbol="" onPress={() => saved.set(saved() + 1)} />
      <Text>{`saved: ${saved()}`}</Text>
      <NativeIconButton symbol="sidebar.leading" text="Sidebar" onPress={() => sidebar.set(sidebar() + 1)} />
      <Text>{`sidebar: ${sidebar()}`}</Text>
      <NativeGlassBar symbols={["plus", "minus"]} labels={["Add", "Remove"]} label="Actions" onChange={(e) => action.set(e.index)} />
      <Text>{`action: ${action()}`}</Text>
      <NativeButton title="Unused" />
    </View>
  );
}

mount(() => <Window id="main">{Scene}</Window>);
