import { mount, View } from "nsh";
import { Window } from "nsh/desktop";
import { useSimulatedForProcess } from "../src/services/system";
import { SystemPage } from "../src/showcase/system/view";

useSimulatedForProcess();

function App() {
  return (
    <Window id="main">
      <View class="flex-1">
        <SystemPage />
      </View>
    </Window>
  );
}

mount(App);
