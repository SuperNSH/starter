import { keyOf } from "./model";
import type { Op, Point } from "./model";
import { NAMES } from "./session";
import type { Session } from "./session";
import { encode, decode } from "./wire";
import type { FromServer, Peer, ToServer } from "./wire";
import { connect } from "./transport";
import type { Link } from "./transport";

export const DEFAULT_URL = "ws://127.0.0.1:8787/room/demo";

const FIRST_BACKOFF_MS = 500;
const MAX_BACKOFF_MS = 8000;
const JOIN_TIMEOUT_MS = 5000;
const PING_AFTER_MS = 4000;
const SILENT_MS = 10000;
const ACTIVE_FOR_MS = 5000;

export type Status =
  | { tag: "off" }
  | { tag: "offline" }
  | { tag: "connecting" }
  | { tag: "joining" }
  | { tag: "connected" }
  | { tag: "waiting"; attempt: number; at: number; why: string }
  | { tag: "refused"; why: string };

export interface Remote {
  peer: Peer;
  cursor: Point | null;
  lastActive: number | null;
}

export function backoffMs(attempt: number): number {
  return Math.min(FIRST_BACKOFF_MS * 2 ** Math.min(Math.max(attempt - 1, 0), 5), MAX_BACKOFF_MS);
}

export function siteId(site: number): string {
  return site.toString(16).padStart(8, "0");
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function samePoint(a: Point | null, b: Point | null): boolean {
  return a === b || (a !== null && b !== null && a[0] === b[0] && a[1] === b[1]);
}

export class LiveSync {
  url = DEFAULT_URL;
  name: string;
  status: Status = { tag: "off" };
  remotes: Remote[] = [];
  sent = 0;
  received = 0;
  replayed = 0;
  private failures = 0;
  private cursorSent: Point | null = null;
  private openedAt = 0;
  private heardAt = 0;
  private pinged = false;
  private link: Link | null = null;

  constructor(site: number) {
    this.name = `Guest ${(site & 0xffff).toString(16).padStart(4, "0")}`;
  }

  connected(): boolean {
    return this.status.tag === "connected";
  }

  remote(id: string): Remote | null {
    return this.remotes.find((r) => r.peer.id === id) ?? null;
  }

  active(remote: Remote, now: number): boolean {
    return remote.lastActive !== null && now - remote.lastActive < ACTIVE_FOR_MS;
  }

  private touch(id: string, now: number): Remote | null {
    const remote = this.remote(id);
    if (remote) remote.lastActive = now;
    return remote;
  }

  private dropLink(): void {
    this.link?.close();
    this.link = null;
  }

  pump(s: Session, pointer: Point | null): void {
    if (!s.link.wanted) {
      const refused = this.status.tag === "refused";
      const had = this.link !== null;
      this.dropLink();
      if (had || (this.status.tag !== "off" && !refused)) {
        this.status = { tag: "off" };
        this.remotes = [];
      }
      return;
    }
    if (s.net.offline) {
      const had = this.link !== null;
      this.dropLink();
      if (had || this.status.tag !== "offline") {
        this.status = { tag: "offline" };
        this.remotes = [];
      }
      return;
    }
    const due =
      this.status.tag === "off" ||
      this.status.tag === "offline" ||
      (this.status.tag === "waiting" && s.now >= this.status.at);
    if (due && this.link === null) this.open(s);
    const link = this.link;
    if (link === null) return;

    let ended: string | null = null;
    for (const event of link.poll()) {
      this.heardAt = s.now;
      this.pinged = false;
      if (event.tag === "refused") {
        s.link.wanted = false;
        this.dropLink();
        this.remotes = [];
        this.status = { tag: "refused", why: event.why };
        return;
      }
      if (event.tag === "open") {
        this.status = { tag: "joining" };
        link.send(encode({ type: "join", peer: this.me(s) }));
      } else if (event.tag === "error") {
        ended = event.why;
      } else if (event.tag === "close") {
        const why = ended ?? `closed (${event.code}) ${event.reason}`;
        ended = why.trim();
        break;
      } else {
        const msg = decode(event.text);
        if (msg) for (const out of this.hear(s, msg)) link.send(encode(out));
      }
    }
    const quiet = Math.max(0, s.now - this.heardAt);
    if (ended === null && !this.connected() && s.now - this.openedAt >= JOIN_TIMEOUT_MS) {
      ended = "timed out joining the room";
    } else if (ended === null && this.connected() && quiet >= SILENT_MS) {
      ended = "no answer from the server";
    } else if (this.connected() && quiet >= PING_AFTER_MS && !this.pinged) {
      this.pinged = true;
      link.send(encode({ type: "ping" }));
    }
    if (ended !== null) {
      this.dropLink();
      this.failures += 1;
      this.remotes = [];
      this.status = { tag: "waiting", attempt: this.failures, at: s.now + backoffMs(this.failures), why: ended };
      return;
    }
    if (this.connected()) {
      for (const op of s.link.queue.splice(0, s.link.queue.length)) {
        this.sent += 1;
        link.send(encode({ type: "op", op }));
      }
      if (pointer !== null && !samePoint(pointer, this.cursorSent)) {
        this.cursorSent = pointer;
        link.send(encode({ type: "cursor", x: pointer[0], y: pointer[1] }));
      }
    }
  }

  private open(s: Session): void {
    const url = this.url.trim();
    try {
      this.link = connect(url);
      this.status = { tag: "connecting" };
      this.openedAt = s.now;
      this.heardAt = s.now;
    } catch (err) {
      s.link.wanted = false;
      this.status = { tag: "refused", why: messageOf(err) };
    }
  }

  private me(s: Session): Peer {
    return { id: siteId(s.site), name: this.name, color: s.site % 4 };
  }

  private hear(s: Session, msg: FromServer): ToServer[] {
    const mine = siteId(s.site);
    switch (msg.type) {
      case "welcome": {
        this.remotes = msg.peers
          .filter((p) => p.id !== mine)
          .map((peer) => ({ peer, cursor: null, lastActive: null }));
        const logged = new Set(msg.ops.map((op) => keyOf(op.stamp)));
        for (const op of msg.ops) {
          this.received += 1;
          this.mergeRemote(s, op, null);
        }
        s.link.queue = [];
        const missing = s.history.filter((op) => !logged.has(keyOf(op.stamp)));
        this.replayed += missing.length;
        this.sent += missing.length;
        this.failures = 0;
        this.status = { tag: "connected" };
        this.cursorSent = null;
        return missing.map((op): ToServer => ({ type: "op", op }));
      }
      case "joined":
        this.remotes = this.remotes.filter((r) => r.peer.id !== msg.peer.id);
        this.remotes.push({ peer: msg.peer, cursor: null, lastActive: s.now });
        return [];
      case "op":
        this.received += 1;
        this.touch(msg.from, s.now);
        this.mergeRemote(s, msg.op, msg.from);
        return [];
      case "cursor": {
        const remote = this.touch(msg.from, s.now);
        if (remote) remote.cursor = [msg.x, msg.y];
        return [];
      }
      case "left":
        this.remotes = this.remotes.filter((r) => r.peer.id !== msg.id);
        return [];
      case "pong":
        return [];
    }
  }

  private author(op: Op, from: string | null): [string, number] {
    const id = from ?? siteId(op.stamp.site);
    const peer = op.stamp.peer;
    const remote = this.remote(id);
    if (remote && peer === 0) return [remote.peer.name, remote.peer.color];
    if (remote) return [`${NAMES[peer % 4]} (${remote.peer.name})`, peer];
    if (op.stamp.site === 0 || peer > 0) return [NAMES[peer % 4], peer];
    return ["Someone", 0];
  }

  private mergeRemote(s: Session, op: Op, from: string | null): void {
    const [who, tint] = this.author(op, from);
    s.receiveRemote(op, who, tint);
  }
}
