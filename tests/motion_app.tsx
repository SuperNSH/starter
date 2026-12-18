import { mount, View } from "nsh";
import type { JSX } from "nsh";
import { MotionPage } from "../src/showcase/motion/view";

function App(): JSX.Element {
  return (
    <View class="flex-1">
      <MotionPage />
    </View>
  );
}

mount(App);
