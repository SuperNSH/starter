import { View } from "nsh";
import type { JSX } from "nsh";
import { fitColumns } from "./Columns";
import * as design from "./Design";

export interface TileGridProps<T> {
  items: readonly T[];
  tile: (item: T) => JSX.Element;
}

export function TileGrid<T>(props: TileGridProps<T>): JSX.Element {
  return (
    <View style={{ display: "grid", gridTemplateColumns: fitColumns(design.layout.tileMin, "auto-fill"), gap: design.space.md }}>
      {() => props.items.map((item) => props.tile(item))}
    </View>
  );
}
