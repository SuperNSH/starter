import { Text, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Card } from "../../ui/Layout";
import { Muted, SectionTitle } from "../../ui/Text";

const ORDERS: { id: number; item: string; status: "pending" | "shipped" | "cancelled"; total: number }[] = [
  { id: 1042, item: "Desk lamp", status: "shipped", total: 89.0 },
  { id: 1041, item: "Standing desk", status: "pending", total: 549.0 },
  { id: 1040, item: "Monitor arm", status: "shipped", total: 129.5 },
  { id: 1039, item: "Cable set", status: "cancelled", total: 24.0 },
  { id: 1038, item: "Herman chair", status: "shipped", total: 312.0 },
  { id: 1037, item: "Footrest", status: "pending", total: 45.0 },
  { id: 1036, item: "Desk mat", status: "shipped", total: 39.0 },
  { id: 1035, item: "Herman desk shelf", status: "shipped", total: 78.0 },
];

export function OrdersView(): JSX.Element {
  const sum = ORDERS.reduce((total, order) => total + order.total, 0);
  return (
    <View class="gap-3">
      <SectionTitle>{t("lists.orders.title")}</SectionTitle>
      <Muted>{t("lists.orders.note")}</Muted>
      <Card class="gap-2 p-4">
        <Muted>{t("lists.orders.caption")}</Muted>
        {ORDERS.map((order) => (
          <View class="flex-row items-center gap-2">
            <Text class="flex-1 text-sm text-foreground">{`${t("lists.orders.order")} ${order.id} · ${order.item}`}</Text>
            <Muted>{t(order.status === "pending" ? "lists.orders.pending" : order.status === "shipped" ? "lists.orders.shipped" : "lists.orders.cancelled")}</Muted>
            <Text class="text-sm text-foreground">{`$${order.total.toFixed(2)}`}</Text>
          </View>
        ))}
        <Muted>{`${t("lists.orders.count")} · $${sum.toFixed(2)}`}</Muted>
      </Card>
    </View>
  );
}
