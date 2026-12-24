import { appInfo, mount, platform } from "nsh";
import { Window } from "nsh/desktop";
import { Startup } from "./src/app/startup";
import { TITLE_BAR } from "./src/shell/host";
import { headerInset } from "./src/shell/Pane";
import { Shell } from "./src/shell/Shell";
import { material as interfaceMaterial } from "./src/store/appearance";
import "./src/ui/Fonts";
import { windowAttributes } from "./src/ui/Glass";
import { windowTitleBar } from "./src/ui/WindowButtons";

function App() {
  const material = () => windowAttributes(interfaceMaterial(), platform.os);
  return (
    <Window
      id="main"
      restoreBounds
      title={appInfo().name ?? "?"}
      titleBar={windowTitleBar(TITLE_BAR, headerInset())}
      transparent={platform.os === "macos" || material().transparent}
      backdrop={material().backdrop}
    >
      <Startup />
      <Shell />
    </Window>
  );
}

mount(App);
