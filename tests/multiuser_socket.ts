// The app's WebSocket, in the test build only: each poll asks the test's room server (host.call) for what happened.
import { host } from "nsh";

type Ev =
  | { tag: "open" }
  | { tag: "message"; text: string }
  | { tag: "error"; why: string }
  | { tag: "close"; code: number; reason: string };

let counter = 0;
// Each test engine restarts the counter, and the hub outlives engines: the id must be unique across them.
const engine = Math.random().toString(36).slice(2, 10);

class RoomSocket {
  readyState = 0;
  onopen: ((e: object) => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  onclose: ((e: { code: number; reason: string; wasClean: boolean }) => void) | null = null;
  private readonly id: string;
  private readonly url: string;
  private outbox: string[] = [];
  private closing = false;
  private busy = false;
  private done = false;
  private readonly timer: ReturnType<typeof setInterval>;

  constructor(url: string) {
    counter += 1;
    this.id = `socket-${engine}-${counter}`;
    this.url = url;
    this.timer = setInterval(() => void this.poll(), 50);
  }

  send(data: string): void {
    this.outbox.push(data);
  }

  close(): void {
    this.closing = true;
  }

  private async poll(): Promise<void> {
    if (this.busy || this.done) return;
    this.busy = true;
    const req = { id: this.id, url: this.url, sends: this.outbox.splice(0, this.outbox.length), close: this.closing };
    try {
      const events = (await host.call("relay", req)) as Ev[];
      for (const e of events) this.dispatch(e);
    } finally {
      this.busy = false;
    }
    if (this.closing && !this.done) this.finish();
  }

  private dispatch(e: Ev): void {
    if (e.tag === "open") {
      this.readyState = 1;
      this.onopen?.({});
    } else if (e.tag === "message") {
      this.onmessage?.({ data: e.text });
    } else if (e.tag === "error") {
      this.onerror?.({ message: e.why });
    } else {
      this.onclose?.({ code: e.code, reason: e.reason, wasClean: e.code === 1000 });
      this.finish();
    }
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    clearInterval(this.timer);
    void host.call("relay", { id: this.id, url: this.url, sends: [], close: true });
  }
}

export function installSocket(): void {
  (globalThis as unknown as { WebSocket: unknown }).WebSocket = RoomSocket;
}
