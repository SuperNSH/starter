export type GroupId = "surfaces" | "accents" | "lines" | "charts" | "sidebar";

export const GROUP_ORDER: readonly GroupId[] = ["surfaces", "accents", "lines", "charts", "sidebar"];

export function groupOf(token: string): GroupId {
  if (token.startsWith("chart-")) return "charts";
  if (token.startsWith("sidebar")) return "sidebar";
  if (["border", "input", "ring", "pane-edge", "glass-selected-edge"].includes(token)) return "lines";
  if (["background", "foreground", "backdrop", "placeholder"].includes(token) || /^(card|popover|muted|glass-)/.test(token)) return "surfaces";
  return "accents";
}

export function groupsOf(names: readonly string[]): { id: GroupId; tokens: string[] }[] {
  return GROUP_ORDER.map((id) => ({ id, tokens: names.filter((name) => groupOf(name) === id) })).filter((group) => group.tokens.length > 0);
}
