import { appInfo, mount, platform } from "nsh";
import { Window } from "nsh/desktop";
import { Startup } from "./src/app/startup";
import { Shell } from "./src/shell/Shell";
import { GLASS, interfaceStyle, offersGlass } from "./src/store/appearance";
import "./src/ui/Fonts";
import { windowAttributes } from "./src/ui/Glass";

function App() {
  const material = () => windowAttributes(interfaceStyle() === GLASS && offersGlass(), platform.os);
  return (
    <Window
      id="main"
      restoreBounds
      title={appInfo().name ?? "?"}
      titleBar={{ style: "hidden", height: 52 }}
      transparent={platform.os === "macos" || material().transparent}
      backdrop={platform.os === "windows" ? "popover" : material().backdrop}
    >
      <Startup />
      <Shell />
    </Window>
  );
}

mount(App);
