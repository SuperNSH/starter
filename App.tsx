import { appInfo, mount, platform } from "nsh";
import { Window } from "nsh/desktop";
import { Startup } from "./src/app/startup";
import { Shell } from "./src/shell/Shell";
import { glassOn } from "./src/store/appearance";
import { windowAttributes } from "./src/ui/Glass";

function App() {
  const material = () => windowAttributes(glassOn(), platform.os);
  return (
    <Window
      id="main"
      restoreBounds
      title={appInfo().name ?? "?"}
      titleBar={{ style: "hidden", height: 52 }}
      transparent={platform.os === "macos" || material().transparent}
      backdrop={material().backdrop}
    >
      <Startup />
      <Shell />
    </Window>
  );
}

mount(App);
