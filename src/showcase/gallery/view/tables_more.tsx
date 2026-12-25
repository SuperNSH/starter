import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { TreeOf, treeRow } from "../../../ui/Tree";
import { TableOf } from "../../../ui/Table";
import { Section } from "../../../ui/Layout";
import { Caption, Muted } from "../../../ui/Text";

const INVOICES = [
  ["INV-1001", "Paid", "$250.00"],
  ["INV-1002", "Pending", "$1,200.00"],
  ["INV-1003", "Overdue", "$89.99"],
];

export function invoiceTotal(rows: string[][]): number {
  return rows.reduce((sum, row) => sum + Number(row[2].replace(/[$,]/g, "")), 0);
}

export function dollars(amount: number): string {
  return `$${amount.toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ",")}`;
}

export function TablesMoreSection(): JSX.Element {
  const expanded = signal(["src", "src/gallery"]);
  const selected = signal("src/main.rs");
  return (
    <Section title={t("gallery.tables_more.title")}>
      <View class="flex-col gap-4">
        <TreeOf
          items={[
            treeRow("src", "src", [
              treeRow("src/main.rs", "main.rs"),
              treeRow("src/gallery", "gallery", [treeRow("src/gallery/page.rs", "page.rs")]),
            ]),
          ]}
          expanded={expanded}
          selected={selected}
          testID="more-tree"
        />
        <Muted>{t("gallery.tables.selected", { item: selected(), n: expanded().length })}</Muted>
        <TableOf
          header={[t("gallery.tables_more.invoice"), t("gallery.tables_more.status"), t("gallery.tables_more.amount")]}
          rows={INVOICES}
        />
        <Caption>{t("gallery.tables_more.caption")}</Caption>
        <Muted>{t("gallery.tables_more.total", { total: dollars(invoiceTotal(INVOICES)) })}</Muted>
      </View>
    </Section>
  );
}
