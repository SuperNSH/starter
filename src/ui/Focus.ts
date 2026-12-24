import { effect, untracked } from "nsh";
import type { Accessor, ViewRef } from "nsh";

export function returnFocusOnClose(open: Accessor<boolean>, target: () => ViewRef | null | undefined): void {
  let was = untracked(open);
  effect(() => {
    const now = open();
    if (was && !now) untracked(() => target()?.focus());
    was = now;
  });
}
