import { token, View } from "nsh";
import type { JSX } from "nsh";
import { withAlpha } from "./Tokens";

export type ScrollEdgeSide = "top" | "bottom";
interface BlurLayer {
  radius: number;
  reach: number;
}

// Stacked masked blurs approximate a progressive blur: each layer is stronger and covers less of the edge.
const DEFAULT_HOLD = 0.35;

const LAYERS: BlurLayer[] = [
  { radius: 2, reach: 1 },
  { radius: 5, reach: 0.75 },
  { radius: 10, reach: 0.5 },
  { radius: 20, reach: 0.3 },
];

function fade(side: ScrollEdgeSide, color: string, hold: number, reach: number): string {
  const direction = side === "top" ? "to bottom" : "to top";
  const clear = withAlpha(color, 0);
  const end = hold + (1 - hold) * reach;
  return `linear-gradient(${direction}, ${color} 0%, ${color} ${Math.round(hold * 100)}%, ${clear} ${Math.round(end * 100)}%)`;
}

export interface ScrollEdgeProps {
  side: ScrollEdgeSide;
  height: number;
  offset?: number;
  solid?: number;
  shade?: number;
  surface?: string;
  testID?: string;
}

export function ScrollEdge(props: ScrollEdgeProps): JSX.Element {
  const ink = () => withAlpha(token("foreground"), 1);
  const hold = () => Math.min(1, Math.max(0, (props.solid ?? props.height * DEFAULT_HOLD) / props.height));
  return (
    <View
      testID={props.testID}
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: props.side === "top" ? (props.offset ?? 0) : undefined,
        bottom: props.side === "bottom" ? (props.offset ?? 0) : undefined,
        height: props.height,
        pointerEvents: "none",
      }}
    >
      {LAYERS.map((layer) => (
        <View
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            pointerEvents: "none",
            backdropFilter: `blur(${layer.radius}px)`,
            maskImage: fade(props.side, ink(), hold(), layer.reach),
          }}
        />
      ))}
      <View
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          pointerEvents: "none",
          backgroundImage: fade(props.side, withAlpha(props.surface ?? token("background"), props.shade ?? 0.35), hold(), 1),
        }}
      />
    </View>
  );
}
