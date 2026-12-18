import { mount, View } from "nsh";
import type { JSX } from "nsh";
import { NativeVsAppPage } from "../src/showcase/native_vs_app/view";

function App(): JSX.Element {
  return (
    <View class="flex-1">
      <NativeVsAppPage />
    </View>
  );
}

mount(App);
