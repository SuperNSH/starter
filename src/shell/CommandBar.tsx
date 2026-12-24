import { View, keymap, token, type JSX } from "nsh";
import { t } from "nsh/i18n";
import { CommandBar, type CommandBarGround, type CommandItem } from "starter-native";
import { page as pageOf, pageTitle, sidebar } from "../app/pages";
import { commandBarRequests } from "../store/shell";
import * as design from "../ui/Design";
import { useMaterial, type Material } from "../ui/Glass";
import { actions, enabled } from "./Commands";
import { commandBarAvailable } from "./host";

const GROUNDS: Record<Material, { ground: CommandBarGround; alpha: number }> = {
  glass: { ground: "glass", alpha: design.material.panel },
  classic: { ground: "frost", alpha: design.material.popupFrost },
  transparent: { ground: "plain", alpha: design.material.overlayClear },
  solid: { ground: "plain", alpha: 1 },
};

function barItems(): CommandItem[] {
  const goTo = t("shell.palette.go_to");
  const pages: CommandItem[] = sidebar().map((route) => {
    const page = pageOf(route);
    return { id: page.key, title: pageTitle(page), group: goTo, symbol: page.symbol, shortcut: "", front: true };
  });
  const commands = actions()
    .filter(enabled)
    .map((c): CommandItem => ({
      shortcut: c.shortcut === null ? "" : keymap.label(c.shortcut),
      id: c.id,
      title: c.title,
      group: c.group,
      symbol: c.symbol,
      front: false,
    }));
  return [...pages, ...commands];
}

export function CommandBarBridge(props: { onRun: (id: string) => void }): JSX.Element {
  if (!commandBarAvailable()) return <View />;
  const material = useMaterial();
  return (
    <CommandBar
      items={barItems()}
      open={commandBarRequests()}
      ground={GROUNDS[material()].ground}
      fill={token("popover")}
      fillAlpha={GROUNDS[material()].alpha}
      onRun={(event) => props.onRun(event.id)}
    />
  );
}
