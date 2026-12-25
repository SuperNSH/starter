import { DataTable, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "nsh/base";
import type { DataTableClasses, DataTableColumn, DataTableProps } from "nsh/base";
import { split, token } from "nsh";
import type { JSX, ViewProps, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { classes } from "./Style";
import { Body, Label } from "./Text";
import * as design from "./Design";

export interface TableOfProps extends ViewProps {
  header: string[];
  rows: string[][];
}

const TABLE_OWN = ["header", "rows", "children"] as const;

export function TableOf(props: TableOfProps): JSX.Element {
  const [own, rest] = split(props, TABLE_OWN);
  return (
    <Table
      {...rest}
      accessibilityLabel={t("ui.table.label")}
      class={classes("w-full flex-col rounded-(--radius-card) bg-card overflow-hidden", rest.class)}
      style={[{ borderWidth: design.border.hairline, borderStyle: "solid", borderColor: token("border") }, rest.style]}
    >
      <TableHeader class="border-b border-border">
        <TableRow>
          <Each of={own.header} key="index">
            {(title) => (
              <TableHead class="min-w-0 flex-1 px-3 py-2">
                <Label style={{ color: token("muted-foreground") }}>{title()}</Label>
              </TableHead>
            )}
          </Each>
        </TableRow>
      </TableHeader>
      <TableBody>
        <Each of={own.rows} key="index">
          {(row, at) => (
            <TableRow class={at() < own.rows.length - 1 ? "border-b border-border" : undefined}>
              <Each of={row()} key="index">
                {(cell) => (
                  <TableCell class="min-w-0 flex-1 px-3 py-2">
                    <Body>{cell()}</Body>
                  </TableCell>
                )}
              </Each>
            </TableRow>
          )}
        </Each>
      </TableBody>
    </Table>
  );
}

export function column(key: string, title: string, width: number): DataTableColumn {
  return { key, title, width, sortable: true };
}

function tableClasses(): DataTableClasses {
  return {
    root: "rounded-(--radius-card) border border-border bg-card overflow-hidden",
    header: "border-b border-border bg-card",
    headerCell: "px-3 py-2 text-xs font-medium text-muted-foreground",
    row: "border-b border-border",
    rowHover: "hover:bg-foreground/6",
    rowSelected: "bg-foreground/10",
    headerCellSorted: "text-foreground font-medium",
    sortIndicator: "ml-1 text-muted-foreground",
    sortAscending: "text-muted-foreground selected:text-foreground",
    sortDescending: "text-muted-foreground selected:text-foreground",
    moveIndicator: "bg-primary",
    cell: "px-3 text-sm text-card-foreground",
    empty: "p-6 text-sm text-muted-foreground",
  };
}

export interface DataTableOfProps extends Omit<DataTableProps, "columns" | "data" | "ref"> {
  columns: DataTableColumn[];
  data: Record<string, unknown>[];
}

const DATA_TABLE_OWN = ["columns", "data"] as const;

export function DataTableOf(props: DataTableOfProps): JSX.Element {
  const [own, rest] = split(props, DATA_TABLE_OWN);
  return (
    <DataTable
      columnSelectable={false}
      {...rest}
      columns={own.columns}
      data={own.data}
      rowHeight={design.height.dense}
      classes={tableClasses()}
      class={classes("rounded-(--radius-card)", rest.class)}
      style={[{ borderWidth: design.border.hairline, borderStyle: "solid", borderColor: token("border") }, rest.style]}
    />
  );
}
