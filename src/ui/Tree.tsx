import { Tree } from "nsh/base";
import type { TreeEntry, TreeItem } from "nsh/base";
import { split, Text, token, View } from "nsh";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";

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
      listStyle={{ padding: 4, gap: 1 }}
      itemClass="min-h-9 rounded-md px-2 py-1.5 text-sm text-foreground hover:bg-accent focus:bg-accent selected:bg-primary selected:text-primary-foreground disabled:opacity-50"
      renderItem={(entry: TreeEntry) => (
        <View class="flex-row items-center gap-2">
          <Text class="text-xs text-muted-foreground">{entry.folder ? "▸" : "·"}</Text>
          <Text class="text-sm" style={{ color: token("foreground") }}>
            {entry.label}
          </Text>
        </View>
      )}
    />
  );
}
