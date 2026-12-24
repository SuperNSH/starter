import { mount, platform } from "nsh";
import { Window } from "nsh/desktop";
import { Startup } from "../src/app/startup";
import { Shell } from "../src/shell/Shell";
import { material as interfaceMaterial } from "../src/store/appearance";
import { windowAttributes } from "../src/ui/Glass";
import { useMemoryForProcess } from "../src/services/secrets";
import { parseConfig, useConfigForProcess } from "../src/services/auth/config";

useMemoryForProcess();
useConfigForProcess(parseConfig({ oidc: { client_id: "starter-client", issuer: "https://localhost", name: "Example ID" } }));

function App() {
  const material = () => windowAttributes(interfaceMaterial(), platform.os);
  return (
    <Window id="main" restoreBounds titleBar={{ style: "hidden", height: 52 }} transparent={material().transparent} backdrop={material().backdrop}>
      <Startup />
      <Shell />
    </Window>
  );
}

mount(App);
