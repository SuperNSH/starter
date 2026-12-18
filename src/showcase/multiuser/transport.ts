export type LinkEvent =
  | { tag: "open" }
  | { tag: "message"; text: string }
  | { tag: "error"; why: string }
  | { tag: "close"; code: number; reason: string }
  | { tag: "refused"; why: string };

export interface Link {
  send(text: string): void;
  poll(): LinkEvent[];
  close(): void;
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

// Throws when the WebSocket global refuses the URL (for example, a host missing from capabilities).
export function connect(url: string): Link {
  const inbox: LinkEvent[] = [];
  const socket = new WebSocket(url);
  socket.onopen = () => inbox.push({ tag: "open" });
  socket.onmessage = (e) => {
    if (typeof e.data === "string") inbox.push({ tag: "message", text: e.data });
  };
  socket.onerror = (e) => inbox.push({ tag: "error", why: e.message });
  socket.onclose = (e) =>
    inbox.push(e.code === 4403 ? { tag: "refused", why: e.reason } : { tag: "close", code: e.code, reason: e.reason });
  return {
    send(text) {
      try {
        socket.send(text);
      } catch (err) {
        inbox.push({ tag: "error", why: messageOf(err) });
      }
    },
    poll() {
      return inbox.splice(0, inbox.length);
    },
    close() {
      try {
        socket.close();
      } catch {
        // already closed
      }
    },
  };
}
