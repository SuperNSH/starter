import { open, test } from "nsh/test";
import type { App } from "nsh/test";

const ROOM = "ws://127.0.0.1:8799/room/web-e2e";

async function connectTo(app: App, url: string) {
  await app.clear("id:mu-live-url");
  await app.type("id:mu-live-url", url);
  await app.press("label:Connect to server");
}

function counts(app: App): number[] {
  const line = app.texts().find((t) => / queued · .* replayed$/.test(t)) ?? "";
  return (line.match(/\d+/g) ?? []).map(Number);
}

test("the web build syncs through the browser's WebSocket", async () => {
  const app = await open("../..", { width: 1280, height: 900, network: "live" });
  await app.waitFor("text:Home");
  await app.press("id:page-multiuser");
  await app.waitFor("id:mu-board", { timeout: 10000 });
  await app.press("role:switch[Demo peers live]");

  await app.press("label:Note tool");
  await app.drag("id:mu-board", { x: 0, y: 0 });
  await app.waitFor("text:Undo (1)");

  await app.press("role:switch[Live mode]");
  await app.clear("id:mu-live-name");
  await app.type("id:mu-live-name", "Web");

  await connectTo(app, "ws://127.0.0.1:8798/room/web-e2e");
  await app.waitFor("text:/^Reconnecting in .* \\(attempt \\d+\\) · (the connection failed|.*[Cc]onnection refused.*|.*actively refused.*\\(os error 10061\\))$/", { timeout: 10000 });
  await app.press("label:Disconnect from server");

  await connectTo(app, ROOM);
  await app.waitFor("text:/^Connected · /", { timeout: 10000 });
  const [, sent, , replayed] = counts(app);
  console.log(`joined: ${sent} sent, ${replayed} replayed`);
  if (replayed < 1 || sent !== replayed) throw new Error(`the join replayed ${replayed} of ${sent}`);

  await app.press("label:Note tool");
  await app.drag("id:mu-board", { x: 120, y: 0 });
  await app.waitFor("text:Undo (2)");
  await app.waitFor(`text:/^0 queued · ${sent + 1} sent · /`, { timeout: 5000 });

  await app.press("label:Disconnect from server");
  await app.waitFor("text:/^Not connected/");
  await app.press("label:Connect to server");
  await app.waitFor("text:/^Connected · /", { timeout: 10000 });
  await app.waitUntil(() => counts(app)[2] === sent + 1 && counts(app)[3] === replayed, { timeout: 5000 });
  console.log(`rejoined: ${counts(app).join(" / ")} (queued / sent / received / replayed)`);
}, 120_000);
