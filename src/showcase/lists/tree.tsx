import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { TreeOf, treeRow } from "../../ui/Tree";
import { Muted, SectionTitle } from "../../ui/Text";
import * as design from "../../ui/Design";

const ITEMS = [
  treeRow("src", "src", [
    treeRow("src/ui", "ui", [treeRow("src/ui/button.rs", "button.rs"), treeRow("src/ui/card.rs", "card.rs"), treeRow("src/ui/theme.rs", "theme.rs")]),
    treeRow("src/features", "features", [treeRow("src/features/lists.rs", "lists.rs"), treeRow("src/features/forms.rs", "forms.rs")]),
    treeRow("src/lib.rs", "lib.rs"),
  ]),
  treeRow("docs", "docs", [treeRow("docs/architecture.md", "architecture.md"), treeRow("docs/coverage.md", "coverage.md")]),
  treeRow("README.md", "README.md"),
];

export function TreeView(): JSX.Element {
  const expanded = signal<string[]>(["src"]);
  const selected = signal("src/lib.rs");
  return (
    <View class="gap-3">
      <SectionTitle>{t("lists.tree.title")}</SectionTitle>
      <View class="w-full" style={{ maxWidth: design.layout.fieldMax }}>
        <TreeOf items={ITEMS} expanded={expanded} selected={selected} testID="tree" />
      </View>
      <Muted testID="tree-status">{t("lists.tree.selected", { id: selected() })}</Muted>
    </View>
  );
}
