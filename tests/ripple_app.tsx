import { mount, signal, View } from "nsh";
import type { JSX } from "nsh";
import { RadioGroupControl } from "../src/ui/Controls";

function App(): JSX.Element {
  const size = signal("Small");
  return (
    <View style={{ padding: 40 }}>
      <RadioGroupControl options={["Small", "Large"]} value={size} testID="sizes" />
    </View>
  );
}

mount(App);
