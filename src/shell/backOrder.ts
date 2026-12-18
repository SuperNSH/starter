export type BackStep = "popPage" | "askExit" | "exit";

export function backStep(depth: number, armed: boolean): BackStep {
  if (depth > 0) return "popPage";
  return armed ? "exit" : "askExit";
}
