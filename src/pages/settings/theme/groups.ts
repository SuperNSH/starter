export type GroupId = "surfaces" | "accents" | "lines" | "charts" | "sidebar";

export const GROUP_ORDER: readonly GroupId[] = ["surfaces", "accents", "lines", "charts", "sidebar"];

export function groupOf(token: string): GroupId {
  if (token.startsWith("chart-")) return "charts";
  if (token.startsWith("sidebar")) return "sidebar";
  if (token === "ring" || token === "pane-edge" || token === "glass-selected-edge") return "lines";
  if (token === "backdrop" || token.startsWith("glass-")) return "surfaces";
  return "accents";
}

export function groupsOf(names: readonly string[]): { id: GroupId; tokens: string[] }[] {
  return GROUP_ORDER.map((id) => ({ id, tokens: names.filter((name) => groupOf(name) === id) })).filter((group) => group.tokens.length > 0);
}
