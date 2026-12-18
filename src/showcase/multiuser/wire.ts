import type { Op } from "./model";

export interface Peer {
  id: string;
  name: string;
  color: number;
}

export type ToServer =
  | { type: "join"; peer: Peer }
  | { type: "op"; op: Op }
  | { type: "cursor"; x: number; y: number }
  | { type: "ping" };

export type FromServer =
  | { type: "welcome"; peers: Peer[]; ops: Op[] }
  | { type: "joined"; peer: Peer }
  | { type: "op"; from: string; op: Op }
  | { type: "cursor"; from: string; x: number; y: number }
  | { type: "left"; id: string }
  | { type: "pong" };

export function encode(msg: ToServer): string {
  return JSON.stringify(msg);
}

function isOp(value: unknown): value is Op {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return "stamp" in v && "obj" in v && "change" in v;
}

export function decode(text: string): FromServer | null {
  let v: Record<string, unknown>;
  try {
    v = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
  switch (v.type) {
    case "welcome": {
      const ops = Array.isArray(v.ops) ? v.ops.filter(isOp) : [];
      return { type: "welcome", peers: (v.peers as Peer[]) ?? [], ops };
    }
    case "joined":
      return { type: "joined", peer: v.peer as Peer };
    case "op":
      return isOp(v.op) ? { type: "op", from: String(v.from), op: v.op } : null;
    case "cursor":
      return { type: "cursor", from: String(v.from), x: Number(v.x), y: Number(v.y) };
    case "left":
      return { type: "left", id: String(v.id) };
    case "pong":
      return { type: "pong" };
    default:
      return null;
  }
}
