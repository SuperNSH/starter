import { Tree } from "nsh/base";
import type { TreeEntry, TreeItem } from "nsh/base";
import { Image, platform, split, Text, token, View } from "nsh";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { CHEVRON_RIGHT, svgUri } from "./Icons";
import { classes } from "./Style";
import * as design from "./Design";

export function treeRow(id: string, label: string, children: TreeItem[] = []): TreeItem {
  return { id, label, children };
}

export interface TreeOfProps {
  items: TreeItem[];
  expanded: Signal<string[]>;
  selected: Signal<string>;
  testID?: string;
}

const TREE_OWN = ["items", "expanded", "selected"] as const;

export function TreeOf(props: TreeOfProps): JSX.Element {
  const [own, rest] = split(props, TREE_OWN);
  return (
    <Tree
      {...rest}
      items={own.items}
      expanded={own.expanded()}
      onExpandedChange={(e) => own.expanded.set(e.expanded)}
      selected={own.selected()}
      onSelectedChange={(e) => own.selected.set(e.selected)}
      accessibilityLabel={t("ui.tree.label")}
      listStyle={{ padding: design.space.tree.list, gap: design.space.tree.gap }}
      itemClass={classes(platform.desktop ? "min-h-8" : "min-h-12", "rounded-(--radius-control) px-2 py-1.5 text-sm text-foreground hover:bg-accent focus:bg-accent justify-center selected:bg-accent selected:font-medium disabled:opacity-50")}
      renderItem={(entry: TreeEntry) => (
        <View class="flex-row items-center gap-2" style={{ paddingLeft: entry.depth * design.space.tree.indent }}>
          {entry.folder ? (
            <Image src={svgUri(CHEVRON_RIGHT)} style={{ width: design.icon.tree, height: design.icon.tree, tintColor: token("muted-foreground"), transform: [{ rotate: own.expanded().includes(entry.id) ? "90deg" : "0deg" }] }} />
          ) : (
            <View style={{ width: design.icon.tree, height: design.icon.tree }} />
          )}
          <Text class="text-sm" style={{ color: token("foreground") }}>
            {entry.label}
          </Text>
        </View>
      )}
    />
  );
}
