import { split, View } from "nsh";
import type { JSX, ViewProps } from "nsh";
import { classes } from "./Style";
import * as design from "./Design";

export interface SwatchesProps extends ViewProps {
  colours: readonly string[];
}

const SWATCHES_OWN = ["colours", "children"] as const;

export function Swatches(props: SwatchesProps): JSX.Element {
  const [own, rest] = split(props, SWATCHES_OWN);
  return (
    <View {...rest} class={classes("flex-row items-center gap-1", rest.class)}>
      <Each of={own.colours as string[]} key="index">
        {(color) => <View testID="swatch-chip" style={{ width: design.height.swatchChip, height: design.height.swatchChip, borderRadius: design.radius.chip, backgroundColor: color() }} />}
      </Each>
    </View>
  );
}
