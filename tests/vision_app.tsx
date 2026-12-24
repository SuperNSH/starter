import { appInfo, mount, platform } from "nsh";
import { useMemoryForProcess } from "../src/services/secrets";
import { Window } from "nsh/desktop";
import { Startup } from "../src/app/startup";
import { Shell } from "../src/shell/Shell";
import { material as interfaceMaterial } from "../src/store/appearance";
import { windowAttributes } from "../src/ui/Glass";

useMemoryForProcess();

function App() {
  const material = () => windowAttributes(interfaceMaterial(), platform.os);
  return (
    <Window
      id="main"
      restoreBounds
      title={appInfo().name ?? "?"}
      titleBar={{ style: "hidden", height: 52 }}
      transparent={material().transparent}
      backdrop={material().backdrop}
    >
      <Startup />
      <Shell />
    </Window>
  );
}

mount(App);
