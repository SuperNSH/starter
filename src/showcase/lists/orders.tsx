import { View } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { GroupCard, GroupRow, GroupSection } from "../../ui/GroupCard";
import { Badge, type BadgeTone } from "../../ui/Layout";
import { Body } from "../../ui/Text";

type Status = "pending" | "shipped" | "cancelled";

const ORDERS: { id: number; item: string; status: Status; total: number }[] = [
  { id: 1042, item: "Desk lamp", status: "shipped", total: 89.0 },
  { id: 1041, item: "Standing desk", status: "pending", total: 549.0 },
  { id: 1040, item: "Monitor arm", status: "shipped", total: 129.5 },
  { id: 1039, item: "Cable set", status: "cancelled", total: 24.0 },
  { id: 1038, item: "Herman chair", status: "shipped", total: 312.0 },
  { id: 1037, item: "Footrest", status: "pending", total: 45.0 },
  { id: 1036, item: "Desk mat", status: "shipped", total: 39.0 },
  { id: 1035, item: "Herman desk shelf", status: "shipped", total: 78.0 },
];

const STATUS: Record<Status, { label: TranslationKey; tone: BadgeTone }> = {
  pending: { label: "lists.orders.pending", tone: "warning" },
  shipped: { label: "lists.orders.shipped", tone: "success" },
  cancelled: { label: "lists.orders.cancelled", tone: "danger" },
};

export function OrdersView(): JSX.Element {
  const sum = ORDERS.reduce((total, order) => total + order.total, 0);
  return (
    <GroupSection title={t("lists.orders.caption")} footnote={`${t("lists.orders.count")} · $${sum.toFixed(2)}`}>
      <GroupCard>
        {ORDERS.map((order, at) => (
          <GroupRow
            first={at === 0}
            label={order.item}
            description={`${t("lists.orders.order")} ${order.id}`}
            control={
              <View class="flex-row items-center gap-3">
                <Badge tone={STATUS[order.status].tone} class="self-center">{t(STATUS[order.status].label)}</Badge>
                <Body class="w-16 text-right tabular-nums">{`$${order.total.toFixed(2)}`}</Body>
              </View>
            }
          />
        ))}
      </GroupCard>
    </GroupSection>
  );
}
