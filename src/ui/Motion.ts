import { context, reduceMotion } from "nsh";
import * as design from "./Design";

export type Pace = "fast" | "normal" | "slow";

export type Pacer = (pace: Pace) => number;

export const Pacing = context<Pacer>((pace) => design.motion[pace]);

export function usePace(): Pacer {
  const pace = Pacing();
  return (kind) => (reduceMotion() ? 0 : pace(kind));
}
