// The room server. It lives in the test's engine, so both apps in a test reach the same room.
type Msg = Record<string, unknown>;
type Ev =
  | { tag: "open" }
  | { tag: "message"; text: string }
  | { tag: "error"; why: string }
  | { tag: "close"; code: number; reason: string };

export interface Request {
  id: string;
  url: string;
  sends: string[];
  close: boolean;
}

interface Sock {
  room: string;
  peer: Msg | null;
  inbox: Ev[];
  dead: boolean;
}

interface Room {
  log: Msg[];
  seen: Set<string>;
  members: Set<string>;
}

function roomName(url: string): string {
  return url.split("/room/").pop() ?? "";
}

class Hub {
  denied = false;
  private readonly down = new Set<string>();
  private readonly silent = new Set<string>();
  private readonly rooms = new Map<string, Room>();
  private readonly socks = new Map<string, Sock>();

  readonly handler = (req: unknown): Ev[] => this.handle(req as Request);

  reset(): void {
    this.denied = false;
    this.down.clear();
    this.silent.clear();
    this.rooms.clear();
    this.socks.clear();
  }

  setDown(room: string, on: boolean): void {
    if (!on) {
      this.down.delete(room);
      return;
    }
    this.down.add(room);
    const r = this.rooms.get(room);
    if (!r) return;
    for (const id of r.members) {
      this.socks.get(id)?.inbox.push({ tag: "close", code: 1006, reason: "" });
    }
    r.members.clear();
  }

  setSilent(room: string, on: boolean): void {
    if (on) this.silent.add(room);
    else this.silent.delete(room);
  }

  private roomOf(name: string): Room {
    let room = this.rooms.get(name);
    if (!room) {
      room = { log: [], seen: new Set(), members: new Set() };
      this.rooms.set(name, room);
    }
    return room;
  }

  private handle(req: Request): Ev[] {
    let sock = this.socks.get(req.id);
    if (!sock) {
      if (req.close) return [];
      sock = { room: roomName(req.url), peer: null, inbox: [], dead: false };
      this.socks.set(req.id, sock);
      this.open(req.id, sock, req.url);
    }
    for (const text of req.sends) this.send(req.id, sock, text);
    if (req.close) {
      this.leave(req.id, sock);
      this.socks.delete(req.id);
      return [];
    }
    return sock.inbox.splice(0, sock.inbox.length);
  }

  private open(id: string, sock: Sock, url: string): void {
    if (this.denied) {
      sock.dead = true;
      sock.inbox.push({ tag: "close", code: 4403, reason: `${url} is not granted: add its host to capabilities.network.hosts in nsh.json` });
    } else if (this.down.has(sock.room)) {
      sock.dead = true;
      sock.inbox.push({ tag: "error", why: "connection refused" });
      sock.inbox.push({ tag: "close", code: 1006, reason: "" });
    } else if (!this.silent.has(sock.room)) {
      this.roomOf(sock.room).members.add(id);
      sock.inbox.push({ tag: "open" });
    }
  }

  private send(id: string, sock: Sock, text: string): void {
    if (sock.dead || this.silent.has(sock.room)) return;
    const room = this.rooms.get(sock.room);
    if (room?.members.has(id)) this.handleMessage(room, id, sock, JSON.parse(text) as Msg);
  }

  private deliver(room: Room, except: string, msg: Msg): void {
    for (const id of room.members) {
      const other = this.socks.get(id);
      if (id !== except && other?.peer) other.inbox.push({ tag: "message", text: JSON.stringify(msg) });
    }
  }

  private handleMessage(room: Room, id: string, sock: Sock, msg: Msg): void {
    const from = (sock.peer?.id as string | undefined) ?? null;
    switch (msg.type) {
      case "join": {
        sock.peer = msg.peer as Msg;
        const peers = [...room.members].flatMap((m) => {
          const p = this.socks.get(m)?.peer;
          return p ? [p] : [];
        });
        sock.inbox.push({ tag: "message", text: JSON.stringify({ type: "welcome", peers, ops: room.log }) });
        this.deliver(room, id, { type: "joined", peer: msg.peer });
        return;
      }
      case "op": {
        if (from === null) return;
        const key = JSON.stringify(msg.op);
        if (room.seen.has(key)) return;
        room.seen.add(key);
        room.log.push(msg.op as Msg);
        this.deliver(room, id, { type: "op", from, op: msg.op });
        return;
      }
      case "ping":
        sock.inbox.push({ tag: "message", text: JSON.stringify({ type: "pong" }) });
        return;
      case "cursor":
        if (from !== null) this.deliver(room, id, { type: "cursor", from, x: msg.x, y: msg.y });
        return;
    }
  }

  private leave(id: string, sock: Sock): void {
    const room = this.rooms.get(sock.room);
    if (!room || !room.members.has(id)) return;
    room.members.delete(id);
    if (sock.peer) this.deliver(room, id, { type: "left", id: sock.peer.id });
  }
}

export const hub = new Hub();

// The stand-in for host.call: only the relay's calls are answered.
export function hostCall(name: string, args: unknown): unknown {
  return name === "relay" ? hub.handler(args) : undefined;
}
