import { mount, signal } from "nsh";
import type { JSX } from "nsh";
import { OverlaysPage } from "../src/showcase/overlays/mod";
import { ShellRoot } from "../src/ui/Glass";

function App(): JSX.Element {
  return (
    <ShellRoot pace={() => 0} material={() => "solid"} testID="shell-root" class="flex-1">
      <OverlaysPage />
    </ShellRoot>
  );
}

mount(App);
