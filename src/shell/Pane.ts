import { LayoutAnimation } from "nsh";
import * as appearance from "../store/appearance";
import { toggleSidebar } from "../store/shell";
import { border } from "../ui/Design";
import { PANE_INSET, PANE_RADIUS } from "../ui/Glass";

export function comfortable(): boolean {
  return appearance.paneStyle() === "comfortable";
}

export function paneInset(): number {
  return comfortable() ? PANE_INSET : 0;
}

export function headerInset(): number {
  return comfortable() ? PANE_INSET + border.hairline : 0;
}

export function paneRadius(): number {
  return comfortable() ? PANE_RADIUS : 0;
}

export function sidebarOnLeft(): boolean {
  return appearance.sidebarSide() === "left";
}

export function motion(kind: "fast" | "normal" | "slow"): number {
  return appearance.motionMs(kind);
}

type Animator = (ms: number) => void;

let animator: Animator = (ms) => LayoutAnimation.configureNext(LayoutAnimation.create(ms));

export function setLayoutAnimator(next: Animator): void {
  animator = next;
}

export function animated(change: () => void): void {
  const ms = motion("normal");
  if (ms > 0) animator(ms);
  change();
}

export function toggleSidebarAnimated(): void {
  animated(toggleSidebar);
}
