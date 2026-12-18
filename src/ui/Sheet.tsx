import { Sheet } from "nsh/base";
import { View } from "nsh";
import type { JSX, Placement, Signal, ViewStyle } from "nsh";
import { sheetGround } from "./Glass";
import { backdrop } from "./Tokens";
import { safeAreaPlus } from "./Style";

export interface SheetOfProps {
  open: Signal<boolean>;
  side: Placement;
  children?: JSX.Element;
}

function corners(side: Placement): ViewStyle {
  if (side === "right") return { borderTopLeftRadius: 12, borderBottomLeftRadius: 12 };
  if (side === "left") return { borderTopRightRadius: 12, borderBottomRightRadius: 12 };
  if (side === "top") return { borderBottomLeftRadius: 12, borderBottomRightRadius: 12 };
  return { borderTopLeftRadius: 12, borderTopRightRadius: 12 };
}

function extent(side: Placement): ViewStyle {
  return side === "left" || side === "right"
    ? { width: 320, maxWidth: 320, height: "100%" }
    : { width: "100%", maxHeight: "90%" };
}

export function SheetOf(props: SheetOfProps): JSX.Element {
  return (
    <Sheet
      open={props.open()}
      onOpenChange={(e) => props.open.set(e.open)}
      side={props.side}
      popupClass="shadow-lg text-card-foreground"
      popupStyle={[sheetGround(), extent(props.side), corners(props.side)]}
      backdropStyle={{ backgroundColor: backdrop() }}
    >
      <View class="w-full flex-col gap-3" style={safeAreaPlus(16)}>
        {props.children}
      </View>
    </Sheet>
  );
}
