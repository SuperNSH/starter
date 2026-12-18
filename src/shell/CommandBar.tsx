import { View, keymap, type JSX } from "nsh";
import { t } from "nsh/i18n";
import { CommandBar, type CommandItem } from "starter-native";
import { page as pageOf, pageTitle, sidebar } from "../app/pages";
import { commandBarRequests } from "../store/shell";
import { actions, enabled } from "./Commands";
import { commandBarAvailable } from "./host";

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
  return <CommandBar items={barItems()} open={commandBarRequests()} onRun={(event) => props.onRun(event.id)} />;
}
