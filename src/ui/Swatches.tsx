import { split, token, View } from "nsh";
import type { JSX, ViewProps } from "nsh";
import { classes } from "./Style";

export interface SwatchesProps extends ViewProps {
  colours: readonly string[];
}

const SWATCHES_OWN = ["colours", "children"] as const;

/** A strip of colour chips; one chip per colour, in order. */
export function Swatches(props: SwatchesProps): JSX.Element {
  const [own, rest] = split(props, SWATCHES_OWN);
  return (
    <View {...rest} class={classes("flex-row items-center gap-1", rest.class)}>
      <Each of={own.colours as string[]} key="index">
        {(color) => <View testID="swatch-chip" style={{ width: 16, height: 16, borderRadius: 4, backgroundColor: color() }} />}
      </Each>
    </View>
  );
}
