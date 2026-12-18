import { mount, View } from "nsh";
import type { JSX } from "nsh";
import { Window } from "nsh/desktop";
import { FloatingPage } from "../src/showcase/floating/view";

function App(): JSX.Element {
  return (
    <Window id="main">
      <View class="flex-1">
        <FloatingPage />
      </View>
    </Window>
  );
}

mount(App);
