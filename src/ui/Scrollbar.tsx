import { Scrollbar } from "nsh/base";
import type { ScrollbarEntrance, ScrollbarMotion } from "nsh/base";
import { token } from "nsh";
import type { JSX, ViewRef } from "nsh";
import { usePace } from "./Motion";
import { withAlpha } from "./Tokens";
import * as design from "./Design";

export interface ScrollbarForProps {
  scroll: ViewRef;
  name: string;
}

const MOTION: ScrollbarMotion = { ...design.motion.scrollbar, entrance: "fade" as ScrollbarEntrance };

const STILL: ScrollbarMotion = { ...MOTION, enter: 0, exit: 0 };

export function ScrollbarFor(props: ScrollbarForProps): JSX.Element {
  const pace = usePace();
  return (
    <Scrollbar
      scroll={props.scroll}
      axis="vertical"
      mode="hover"
      motion={pace("fast") === 0 ? STILL : MOTION}
      accessibilityLabel={props.name}
      class="absolute top-0 right-0 bottom-0 w-2"
      thumbClass="mx-1 w-full rounded-full transition-all"
      thumbStyle={{ transitionDuration: pace("fast"), backgroundColor: withAlpha(token("muted-foreground"), design.alpha.half) }}
    />
  );
}
