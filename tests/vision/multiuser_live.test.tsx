// Live mode against a real `tools/collab-server` on 127.0.0.1:8799, run on
// the web build (`nsh test --target web tests/vision/multiuser_live.test.tsx`,
// headless Chrome): the browser's own WebSocket carries the ops. Start the
// server first: `cargo run --manifest-path tools/collab-server/Cargo.toml -- 8799`.
import { open, test } from "nsh/test";
import type { App } from "nsh/test";

const ROOM = "ws://127.0.0.1:8799/room/web-e2e";

async function connectTo(app: App, url: string) {
  await app.clear("id:mu-live-url");
  await app.type("id:mu-live-url", url);
  await app.press("label:Connect to server");
}

// "<q> queued · <s> sent · <r> received · <p> replayed", as numbers.
function counts(app: App): number[] {
  const line = app.texts().find((t) => / queued · .* replayed$/.test(t)) ?? "";
  return (line.match(/\d+/g) ?? []).map(Number);
}

test("the web build syncs through the browser's WebSocket", async () => {
  const app = await open("../..", { width: 1280, height: 900 });
  await app.waitFor("text:Home");
  await app.press("id:page-multiuser");
  await app.waitFor("id:mu-board", { timeout: 10000 });
  await app.press("role:switch[Demo peers live]");

  // A note made before connecting is in no server log yet: the join replays it.
  await app.press("label:Note tool");
  await app.drag("id:mu-board", { x: 0, y: 0 });
  await app.waitFor("text:Undo (1)");

  await app.press("role:switch[Live mode]");
  await app.clear("id:mu-live-name");
  await app.type("id:mu-live-name", "Web");

  // Nobody listens on this port: the link fails and backs off.
  await connectTo(app, "ws://127.0.0.1:8798/room/web-e2e");
  await app.waitFor("text:/^Reconnecting in .* \\(attempt \\d+\\) · the connection failed$/", { timeout: 10000 });
  await app.press("label:Disconnect from server");

  await connectTo(app, ROOM);
  await app.waitFor("text:/^Connected · /", { timeout: 10000 });
  const [, sent, , replayed] = counts(app);
  console.log(`joined: ${sent} sent, ${replayed} replayed`);
  if (replayed < 1 || sent !== replayed) throw new Error(`the join replayed ${replayed} of ${sent}`);

  // A note made while connected goes straight out.
  await app.press("label:Note tool");
  await app.drag("id:mu-board", { x: 0, y: 90 });
  await app.waitFor("text:Undo (2)");
  await app.waitUntil(() => counts(app)[0] === 0 && counts(app)[1] === sent + 1, { timeout: 5000 });

  // Close and come back: the server's log holds every op, so the welcome
  // brings them all and nothing more is replayed.
  await app.press("label:Disconnect from server");
  await app.waitFor("text:/^Not connected/");
  await app.press("label:Connect to server");
  await app.waitFor("text:/^Connected · /", { timeout: 10000 });
  await app.waitUntil(() => counts(app)[2] === sent + 1 && counts(app)[3] === replayed, { timeout: 5000 });
  console.log(`rejoined: ${counts(app).join(" / ")} (queued / sent / received / replayed)`);
});
