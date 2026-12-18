import { effect, untracked } from "nsh";
import type { Accessor, ViewRef } from "nsh";

/** Gives the keyboard focus to `target` when `open` goes from true to false (a sheet closing), as the legacy body.focus() did. */
export function returnFocusOnClose(open: Accessor<boolean>, target: () => ViewRef | null | undefined): void {
  let was = untracked(open);
  effect(() => {
    const now = open();
    if (was && !now) untracked(() => target()?.focus());
    was = now;
  });
}
