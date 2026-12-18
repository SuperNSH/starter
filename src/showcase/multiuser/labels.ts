import { t } from "nsh/i18n";
import { token } from "nsh";
import { stampLabel } from "./model";
import type { Kind, Outcome, PeerId } from "./model";
import type { Tool } from "./session";

const TOOL_KEYS = {
  select: "multiuser.tool.select",
  move: "multiuser.tool.move",
  note: "multiuser.tool.note",
  rect: "multiuser.tool.rect",
  ellipse: "multiuser.tool.ellipse",
  pen: "multiuser.tool.pen",
  connect: "multiuser.tool.connect",
  delete: "multiuser.tool.delete",
} as const;

export function toolName(tool: Tool): string {
  return t(TOOL_KEYS[tool]);
}

const KIND_KEYS = {
  note: "multiuser.kind.note",
  rect: "multiuser.kind.rect",
  ellipse: "multiuser.kind.ellipse",
  stroke: "multiuser.kind.stroke",
  connector: "multiuser.kind.connector",
} as const;

export function kindName(kind: Kind): string {
  return t(KIND_KEYS[kind]);
}

const PEER_TINTS = ["chart-1", "chart-2", "chart-3", "chart-4"] as const;
const OBJECT_TINTS = ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] as const;

export function peerTint(peer: PeerId): string {
  return token(PEER_TINTS[peer % 4]);
}

export function objectTint(index: number): string {
  return token(OBJECT_TINTS[index % 5]);
}

export function outcomeLabel(outcome: Outcome): string {
  switch (outcome.tag) {
    case "applied":
      return t("multiuser.outcome.applied");
    case "superseded":
      return t("multiuser.outcome.lost", { by: stampLabel(outcome.by) });
    case "duplicate":
      return t("multiuser.outcome.duplicate");
    case "refused":
      return t("multiuser.outcome.refused");
  }
}
