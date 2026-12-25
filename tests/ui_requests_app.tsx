import { mount, signal, Text, View } from "nsh";
import type { JSX, ViewRef } from "nsh";
import { Body } from "../src/ui/Text";
import { Button } from "../src/ui/Button";
import { returnFocusOnClose } from "../src/ui/Focus";
import { SheetOf } from "../src/ui/Sheet";

const LONG = "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.";

function App(): JSX.Element {
  const sheet = signal(false);
  const focused = signal(0);
  const count = signal(0);
  let rows: ViewRef | null = null;
  returnFocusOnClose(sheet, () => rows);
  return (
    <View class="flex-1 flex-col gap-3 p-4">
      <Body testID="clamped" numberOfLines={1}>{LONG}</Body>
      <Body testID="full">{LONG}</Body>
      <Button testID="open-sheet" name="Open sheet" onPress={() => sheet.set(true)}>Open sheet</Button>
      <SheetOf open={sheet} title="Sheet">
        <Text>Sheet body</Text>
        <Button testID="close-sheet" name="Close sheet" onPress={() => sheet.set(false)}>Close sheet</Button>
      </SheetOf>
      <View testID="rows" focusable ref={(node) => { rows = node; }} onFocusIn={() => focused.set(focused() + 1)} class="h-12 bg-card">
        <Text>Rows</Text>
      </View>
      <Text testID="focus-note">{`rows focused ${focused()}`}</Text>
      <Button testID="counter" name="Count" onPress={() => count.set(count() + 1)}>{() => `count ${count()}`}</Button>
    </View>
  );
}

mount(App);
