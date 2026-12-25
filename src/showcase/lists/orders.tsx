import { View } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import type { DataTableCell, DataTableColumn } from "nsh/base";
import { GroupSection } from "../../ui/GroupCard";
import { Badge, type BadgeTone } from "../../ui/Layout";
import { column, DataTableOf } from "../../ui/Table";
import * as design from "../../ui/Design";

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

function statusCell(cell: DataTableCell): JSX.Element {
  const status = STATUS[cell.text as Status];
  return (
    <View class="size-full flex-row items-center px-3">
      <Badge tone={status.tone} class="self-center">{t(status.label)}</Badge>
    </View>
  );
}

function columns(): DataTableColumn[] {
  const fixed = { sortable: false, movable: false, resizable: false };
  return [
    { ...column("id", t("lists.orders.order"), 72), ...fixed, grow: 1 },
    { ...column("item", t("lists.orders.item"), 140), ...fixed, grow: 3 },
    { ...column("status", t("lists.orders.status"), 100), ...fixed, grow: 1, renderCell: statusCell },
    { ...column("total", t("lists.orders.amount"), 80), ...fixed, grow: 1, align: "end" },
  ];
}

export function OrdersView(): JSX.Element {
  const sum = ORDERS.reduce((total, order) => total + order.total, 0);
  const data = ORDERS.map((order) => ({ id: String(order.id), item: order.item, status: order.status, total: `$${order.total.toFixed(2)}` }));
  return (
    <GroupSection title={t("lists.orders.caption")} footnote={`${t("lists.orders.count")} · $${sum.toFixed(2)}`}>
      <DataTableOf
        testID="orders-table"
        accessibilityLabel={t("lists.orders.caption")}
        class="w-full"
        style={{ height: (ORDERS.length + 1) * design.height.dense + 2 * design.border.hairline }}
        rowSelectable={false}
        columns={columns()}
        data={data}
      />
    </GroupSection>
  );
}
