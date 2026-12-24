import { appInfo, mount, platform } from "nsh";
import { Window } from "nsh/desktop";
import { Startup } from "./src/app/startup";
import { TITLE_BAR } from "./src/shell/host";
import { paneInset } from "./src/shell/Pane";
import { Shell } from "./src/shell/Shell";
import { material as interfaceMaterial } from "./src/store/appearance";
import "./src/ui/Fonts";
import { windowAttributes } from "./src/ui/Glass";

const PANE_BORDER = 1;

function App() {
  const material = () => windowAttributes(interfaceMaterial(), platform.os);
  const controlsRow = () => (platform.os === "macos" || paneInset() === 0 ? TITLE_BAR : TITLE_BAR + 2 * (paneInset() + PANE_BORDER));
  return (
    <Window
      id="main"
      restoreBounds
      title={appInfo().name ?? "?"}
      titleBar={{ style: "hidden", height: controlsRow() }}
      transparent={platform.os === "macos" || material().transparent}
      backdrop={material().backdrop}
    >
      <Startup />
      <Shell />
    </Window>
  );
}

mount(App);
