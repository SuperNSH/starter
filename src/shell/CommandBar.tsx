import { View, appInfo, keymap, token, type JSX } from "nsh";
import { t } from "nsh/i18n";
import { CommandBar, type CommandBarGround, type CommandItem } from "starter-native";
import { page as pageOf, pageTitle, sidebar } from "../app/pages";
import { commandBarRequests } from "../store/shell";
import { MARK_GLYPH } from "../ui/BrandMark";
import * as design from "../ui/Design";
import { useMaterial, type Material } from "../ui/Glass";
import { COMMAND, SEARCH, lucide } from "../ui/Icons";
import { withAlpha } from "../ui/Tokens";
import { actions, enabled } from "./Commands";
import { commandBarAvailable } from "./host";

const HOTKEY = "⌥Space";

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
    return { id: page.key, title: pageTitle(page), group: goTo, icon: lucide(page.icon), shortcut: "", front: true };
  });
  const commands = actions()
    .filter(enabled)
    .map((c): CommandItem => ({
      shortcut: c.shortcut === null ? "" : keymap.label(c.shortcut),
      id: c.id,
      title: c.title,
      group: c.group,
      icon: COMMAND,
      front: false,
    }));
  return [...pages, ...commands];
}

function family(stack: string): string {
  return stack.split(",")[0]!.trim().replace(/^["']|["']$/g, "");
}

function barLook() {
  return {
    font: family(token("font-sans")),
    mono: family(token("font-mono")),
    ink: token("popover-foreground"),
    muted: token("muted-foreground"),
    highlight: withAlpha(token("foreground"), design.alpha.light),
    keycap: withAlpha(token("foreground"), design.alpha.faint),
    line: token("border"),
    searchIcon: SEARCH,
    mark: MARK_GLYPH,
  };
}

function barMetrics() {
  const searchIcon = design.sized(design.icon.compact);
  return {
    width: design.palette.width,
    height: design.palette.height,
    corner: design.radius.overlay,
    rowCorner: design.radius.panel,
    chipCorner: design.radius.inner,
    row: design.sized(design.height.cell),
    rowGap: design.palette.side,
    rowSide: design.palette.side,
    listPadding: design.palette.inset,
    listGap: design.space.tight,
    icon: design.icon.medium,
    searchIcon,
    searchSide: design.palette.edge,
    searchBlock: (design.palette.search - design.height.compact) / 2,
    searchHeight: design.height.compact,
    searchInset: (design.icon.medium + design.palette.side - searchIcon) / 2,
    chipSide: design.space.sm,
    chipBlock: design.space.tight,
    footer: design.palette.footer,
    footerSide: design.palette.edge,
    line: design.border.hairline,
    body: design.font.body,
    caption: design.font.caption,
  };
}

function barWords() {
  const name = appInfo().name ?? "";
  return {
    name,
    placeholder: t("command_bar.placeholder"),
    open: t("command_bar.open"),
    show: t("command_bar.show", { name }),
    quit: t("command_bar.quit", { name }),
    hints: t("command_bar.hints"),
    anywhere: t("command_bar.anywhere", { key: HOTKEY }),
    empty: t("command_bar.empty"),
  };
}

export function CommandBarBridge(props: { onRun: (id: string) => void }): JSX.Element {
  if (!commandBarAvailable()) return <View />;
  const material = useMaterial();
  return (
    <CommandBar
      items={barItems()}
      look={barLook()}
      metrics={barMetrics()}
      words={barWords()}
      open={commandBarRequests()}
      ground={GROUNDS[material()].ground}
      fill={token("popover")}
      fillAlpha={GROUNDS[material()].alpha}
      onRun={(event) => props.onRun(event.id)}
    />
  );
}
