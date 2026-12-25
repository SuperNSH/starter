import { expect, open, test, type App } from "nsh/test";

function app(options: { storage?: Record<string, string> | null; clipboard?: string | null; onPick?: boolean } = {}): Promise<App> {
  return open("./platform_app.tsx", {
    width: 1024,
    height: 3600,
    clock: { time: 0 },
    platform: "ios",
    storage: options.storage ?? null,
    clipboard: options.clipboard ?? null,
  });
}

function device(safeArea: { top: number; right: number; bottom: number; left: number }): Promise<App> {
  return open("./platform_device_app.tsx", {
    width: 1024,
    height: 3600,
    clock: { time: 0 },
    platform: "ios",
    safeArea,
  });
}

test("locale_switch_re_renders_strings", async () => {
  const opened = await app();
  await opened.waitFor("text:Clipboard");
  await opened.nativeEvent("id:platform-language", "change", { index: 1 });
  await opened.waitFor("text:剪贴板");
  await opened.waitFor("text:当前: zh-CN");
});

test("clipboard_roundtrips_through_the_ui", async () => {
  const opened = await app();
  await opened.waitFor("id:platform-clipboard-copy");
  await opened.type("id:platform-clipboard-draft", "Buy milk");
  await opened.press("id:platform-clipboard-copy");
  expect(opened.clipboard()).toBe("Buy milk");
  await opened.clear("id:platform-clipboard-draft");
  await opened.press("id:platform-clipboard-paste");
  await opened.waitUntil(() => opened.value("id:platform-clipboard-draft") === "Buy milk", { timeout: 2000 });
  expect(opened.value("id:platform-clipboard-draft")).toBe("Buy milk");
});

test("device_page_renders_its_sections", async () => {
  const opened = await device({ top: 47, right: 0, bottom: 34, left: 0 });
  await opened.waitFor("text:47 pt");
  expect(opened.shows("text:34 pt")).toBe(true);
  expect(opened.count("id:platform-device-model")).toBe(1);
});

test("picker_shows_the_picked_file_name", async () => {
  const opened = await app();
  await opened.waitFor("id:platform-picker-pick");
  opened.onPick(() => [{ name: "trail-photo.jpg", type: "image/jpeg", data: new Uint8Array([0xff, 0xd8, 0xff, 0xe0]) }]);
  await opened.press("id:platform-picker-pick");
  await opened.waitFor("text:trail-photo.jpg · image/jpeg");
});

test("speech_transcribes_a_heard_phrase", async () => {
  const opened = await app();
  await opened.waitFor("id:platform-speech-start");
  await opened.press("id:platform-speech-start");
  await opened.fake("nsh-extra/speech", "hear", ["hello nsh"]);
  await opened.fake("nsh-extra/speech", "end", []);
  await opened.waitFor("text:hello nsh");
});

test("notifications_report_a_platform_that_shows_none", async () => {
  const opened = await app();
  await opened.waitFor("text:Notifications unavailable here");
  await opened.press("id:platform-notifications-send");
  await opened.waitFor("text:The system took none");
  await opened.waitFor("text:1 unread");
  await opened.waitFor("text:/shown as a toast/");
  await opened.press("id:platform-notifications-send");
  await opened.waitFor("text:2 unread");
  await opened.press("id:platform-inbox-read");
  await opened.waitFor("text:0 unread");
  await opened.press("id:platform-inbox-clear");
  await opened.waitFor("text:Nothing in the inbox yet.");
});

test("keyboard_height_updates_the_page", async () => {
  const opened = await app();
  await opened.waitFor("id:platform-keyboard-draft");
  await opened.setKeyboardHeight(320);
  await opened.waitFor("text:320 pt");
  await opened.type("id:platform-keyboard-draft", "still visible");
  await opened.waitFor("text:still visible");
});
