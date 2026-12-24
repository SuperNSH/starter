import { Scrollbar } from "nsh/base";
import type { ScrollbarEntrance, ScrollbarMotion } from "nsh/base";
import { token } from "nsh";
import type { JSX, ViewRef } from "nsh";
import { withAlpha } from "./Tokens";
import * as design from "./Design";

export interface ScrollbarForProps {
  scroll: ViewRef;
  name: string;
}

const MOTION: ScrollbarMotion = { ...design.motion.scrollbar, entrance: "fade" as ScrollbarEntrance };

export function ScrollbarFor(props: ScrollbarForProps): JSX.Element {
  return (
    <Scrollbar
      scroll={props.scroll}
      axis="vertical"
      mode="hover"
      motion={MOTION}
      accessibilityLabel={props.name}
      class="absolute top-0 right-0 bottom-0 w-2"
      thumbClass="mx-1 w-full rounded-full transition-all duration-150"
      thumbStyle={{ backgroundColor: withAlpha(token("muted-foreground"), design.alpha.scrollbarThumb) }}
    />
  );
}
