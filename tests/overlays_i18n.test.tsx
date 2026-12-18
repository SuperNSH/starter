import { open, test, type App } from "nsh/test";

function start(): Promise<App> {
  return open("./overlays_i18n_app.tsx", { platform: "macos", width: 1280, height: 4000, clock: { time: 0 } });
}

async function roundTrip(app: App, zh: string[], en: string[]): Promise<void> {
  for (const line of en) await app.waitFor(`text:${line}`);
  await app.press("id:to-zh");
  for (const line of zh) await app.waitFor(`text:${line}`);
  await app.press("id:to-en");
  for (const line of en) await app.waitFor(`text:${line}`);
  await app.waitFor(`text:${zh[0]}`, { state: "gone", timeout: 1000 });
}

test("the_pages_switch_to_chinese_and_back", async () => {
  const app = await start();
  await roundTrip(app, ["重命名文件…", "警告对话框", "尚无警告"], ["Rename file…", "Alert dialog", "No alert yet"]);
});
