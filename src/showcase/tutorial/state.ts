import { announce, signal, type ViewRef } from "nsh";
import { t } from "nsh/i18n";
import * as config from "../../store/config";
import { STEPS, TARGETS, nextProgress, backProgress, progressLabel, startProgress, type Progress, type Rect } from "./tour";

export const progress = signal<Progress | null>(null);
export const spot = signal<Rect | null>(null);
export const size = signal({ w: 0, h: 0 });
export const optedOut = signal(false);
export const refs: { root: ViewRef | null; targets: (ViewRef | null)[] } = {
  root: null,
  targets: TARGETS.map(() => null),
};

function same(a: Progress | null, b: Progress): boolean {
  return a !== null && a.at === b.at && a.total === b.total;
}

export function setOptedOut(on: boolean): void {
  optedOut.set(on);
  config.update((current) => ({ ...current, tutorialDismissed: on }));
}

export function start(): void {
  go(startProgress(STEPS.length));
}

export function startUnlessOptedOut(): void {
  if (!optedOut() && progress() === null) start();
}

export function next(): void {
  const current = progress();
  if (current === null) return;
  const following = nextProgress(current);
  if (following === null) close(t("tutorial.announce.finished"));
  else go(following);
}

export function back(): void {
  const current = progress();
  if (current !== null) go(backProgress(current));
}

export function close(why: string): void {
  if (progress() === null) return;
  progress.set(null);
  spot.set(null);
  announce(why);
}

export function go(next: Progress): void {
  const step = STEPS[next.at];
  progress.set(next);
  spot.set(null);
  announce(`${progressLabel(next)}. ${t(step.title)}: ${t(step.body)}`);
  refs.targets[step.target]?.reveal({ vertical: "center", animated: true });
  measure();
}

export function measure(): void {
  const current = progress();
  if (current === null) return;
  const step = STEPS[current.at];
  const target = refs.targets[step.target];
  const root = refs.root;
  if (!target || !root) return;
  void (async () => {
    const at = await target.measure();
    const origin = await root.measure();
    if (!at || !origin || !same(progress(), current)) return;
    spot.set({
      x: at.pagePosition.x - origin.pagePosition.x,
      y: at.pagePosition.y - origin.pagePosition.y,
      w: at.bounds.size.width,
      h: at.bounds.size.height,
    });
  })();
}
