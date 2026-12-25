import { View, windowSize } from "nsh";
import type { JSX } from "nsh";
import * as design from "./Design";

function columns(): number {
  const width = windowSize().width;
  return width >= design.layout.threeColumns ? 3 : width >= design.layout.wideContent ? 2 : 1;
}

function rowsOf<T>(items: readonly T[], size: number): (T | null)[][] {
  const rows: (T | null)[][] = [];
  for (let start = 0; start < items.length; start += size) {
    const row: (T | null)[] = items.slice(start, start + size);
    while (row.length < size) row.push(null);
    rows.push(row);
  }
  return rows;
}

export interface TileGridProps<T> {
  items: readonly T[];
  tile: (item: T) => JSX.Element;
}

export function TileGrid<T>(props: TileGridProps<T>): JSX.Element {
  return (
    <View class="flex-col" style={{ gap: design.space.md }}>
      {() =>
        rowsOf(props.items, columns()).map((row) => (
          <View class="flex-row" style={{ gap: design.space.md }}>
            {row.map((item) => (item === null ? <View class="flex-1" style={{ flexBasis: 0, borderWidth: design.border.hairline, borderColor: "transparent" }} /> : props.tile(item)))}
          </View>
        ))
      }
    </View>
  );
}
