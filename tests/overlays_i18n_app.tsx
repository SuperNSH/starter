import { mount, signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import { setAppLocale } from "../src/store/locale";
import { OverlaysPage } from "../src/showcase/overlays/mod";
import { ShellRoot } from "../src/ui/Glass";

function App(): JSX.Element {
  return (
    <ShellRoot pace={() => 0} material={() => "solid"} class="flex-1">
      <View class="flex-row">
        <View testID="to-zh" role="button" accessibilityLabel="To Chinese" onPress={() => setAppLocale("zh-CN")}>
          <Text>zh</Text>
        </View>
        <View testID="to-en" role="button" accessibilityLabel="To English" onPress={() => setAppLocale("en")}>
          <Text>en</Text>
        </View>
      </View>
      <OverlaysPage />
    </ShellRoot>
  );
}

mount(App);
