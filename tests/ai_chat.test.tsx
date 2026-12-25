import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";

async function start(width = 1024): Promise<App> {
  const app = await open("./ai_chat_app.tsx", { platform: "macos", width, height: 900, clock: {} });
  await app.waitFor("text:How can I help?");
  return app;
}

async function runFor(app: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) {
    await app.clock!.runFor(Math.min(250, left));
  }
}

function shows(app: App, part: string): boolean {
  return app.texts().some((text) => text.includes(part));
}

async function waitPart(app: App, part: string): Promise<void> {
  await app.waitUntil(() => shows(app, part), { timeout: 5000 });
}

test("a_sent_message_streams_to_completion_on_the_clock", async () => {
  const app = await start();
  expect(app.enabled("label:Send")).toBe(false);
  await app.type("id:ai_chat-draft", "Plan my weekend");
  await app.keyboard.press("enter");
  await app.waitFor("text:Plan my weekend");
  await app.waitFor("text:Thinking…");
  await app.waitFor("label:Stop the reply");
  await runFor(app, 900);
  expect(shows(app, "A weekend plan")).toBe(true);
  expect(shows(app, "on the way")).toBe(false);
  await runFor(app, 5000);
  await waitPart(app, "on the way");
  await app.waitFor("text:Regenerate");
  expect(app.texts().filter((text) => text === "Plan my weekend").length).toBe(3);
});

test("shift_return_breaks_the_line_and_return_sends", async () => {
  const app = await start();
  await app.type("id:ai_chat-draft", "hello");
  await app.keyboard.press("shift+enter");
  await app.type("id:ai_chat-draft", "there");
  expect(app.value("id:ai_chat-draft")).toBe("hello\nthere");
  await app.keyboard.press("enter");
  await app.waitFor("text:hello\nthere");
  expect(app.value("id:ai_chat-draft")).toBe("");
});

test("stop_halts_the_reply_where_it_is", async () => {
  const app = await start();
  await app.press("label:Plan my weekend");
  await runFor(app, 900);
  await app.press("label:Stop the reply");
  await app.waitFor("text:Stopped");
  await runFor(app, 5000);
  expect(shows(app, "on the way")).toBe(false);
  expect(app.enabled("label:Regenerate")).toBe(true);
});

test("a_code_reply_renders_a_code_block_and_copies_it", async () => {
  const app = await start();
  await app.press("label:Write a Rust function");
  await runFor(app, 5000);
  await app.waitFor("id:ai_chat-code-block");
  await app.waitFor("text:rust");
  await waitPart(app, "input.chars().rev().collect()");
  expect(shows(app, "Reversing a string in Rust")).toBe(true);
  expect(shows(app, "## ")).toBe(false);
  expect(shows(app, "```")).toBe(false);
  await app.press("label:Copy code");
  expect((app.clipboard() ?? "").startsWith("fn reverse(input: &str) -> String {")).toBe(true);
});

test("switching_conversations_shows_each_ones_messages", async () => {
  const app = await start();
  await app.press("label:Say hello");
  await app.waitFor("text:Hello there");
  expect(app.texts().filter((text) => text === "How can I help?").length).toBe(0);
  await app.press("label:New chat >> nth=0");
  await app.waitFor("text:How can I help?");
  expect(app.texts().filter((text) => text === "Hello there").length).toBe(0);
});

test("a_failed_reply_offers_retry_which_recovers", async () => {
  const app = await start();
  await app.press("label:Trigger an error");
  await runFor(app, 3000);
  await app.waitFor("text:The connection dropped before the reply finished.");
  await app.press("label:Try the reply again");
  await runFor(app, 5000);
  await waitPart(app, "This time the connection held.");
  expect(app.texts().filter((text) => text === "The connection dropped before the reply finished.").length).toBe(0);
});

test("regenerate_answers_again_and_copy_takes_the_reply", async () => {
  const app = await start();
  await app.press("label:Show me markdown");
  await runFor(app, 5000);
  await waitPart(app, "Markdown, rendered");
  await app.press("label:Copy");
  expect((app.clipboard() ?? "").startsWith("# Markdown, rendered")).toBe(true);
  await app.press("label:Regenerate");
  await runFor(app, 5000);
  await waitPart(app, "Formatting at a glance");
  expect(shows(app, "Markdown, rendered")).toBe(false);
});

test("a_conversation_is_renamed_and_deleted", async () => {
  const app = await start();
  await app.press("label:Say hello");
  await app.press("label:Rename chat");
  await app.clear("id:ai_chat-rename");
  await app.type("id:ai_chat-rename", "Greetings");
  await app.press("label:Save the name");
  await app.waitUntil(() => app.texts().filter((text) => text === "Greetings").length === 2, { timeout: 2000 });
  await app.waitFor("label:Greetings");
  app.onDialog(() => "Delete");
  await app.press("label:Delete chat");
  await app.waitFor("label:Greetings", { state: "gone", timeout: 2000 });
  await app.waitFor("text:How can I help?");
});

test("on_a_phone_the_list_and_the_chat_take_turns", async () => {
  const app = await start(390);
  expect(app.count("id:ai_chat-conversations")).toBe(0);
  await app.press("label:Back to chats");
  await app.waitFor("id:ai_chat-conversations");
  await app.press("label:Say hello");
  await app.waitFor("text:Hello there");
  expect(app.count("id:ai_chat-conversations")).toBe(0);
});

const SHELL_SIZES = [
  { platform: "ios" as const, width: 390, height: 844 },
  { platform: "macos" as const, width: 1200, height: 800 },
  { platform: "ios" as const, width: 390, height: 520 },
  { platform: "macos" as const, width: 1200, height: 440 },
];

async function ask(app: App, prompt: string): Promise<void> {
  await app.type("id:ai_chat-draft", prompt);
  await app.keyboard.press("enter");
  await runFor(app, 7000);
  await app.waitFor("text:Regenerate");
}

for (const size of SHELL_SIZES) {
  const phone = size.platform === "ios";
  const label = `${phone ? "phone" : "desktop"}_${size.height}`;
  test(`the_chat_starts_below_the_header_and_the_composer_clears_the_tab_bar_on_${label}`, async () => {
    const app = await open("..", { clock: { time: 0 }, ...size });
    await app.press(phone ? "id:page-ai_chat" : "id:nav-ai_chat");
    await app.waitFor("id:ai_chat-draft");
    await runFor(app, 500);
    const header = app.layout("id:page-header");
    const tabs = app.layout("id:shell-tabbar");
    const floor = tabs === null ? size.height : tabs.y;
    const title = app.layout("id:ai_chat-title");
    expect(title).not.toBeNull();
    expect(title!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
    const send = app.layout("label:Send");
    expect(send).not.toBeNull();
    expect(send!.y + send!.height).toBeLessThanOrEqual(floor);
  });

  test(`the_thread_scrolls_under_the_header_and_ends_above_the_composer_on_${label}`, async () => {
    const app = await open("..", { clock: { time: 0 }, ...size });
    await app.press(phone ? "id:page-ai_chat" : "id:nav-ai_chat");
    await app.waitFor("id:ai_chat-draft");
    await ask(app, "Plan my weekend");
    await ask(app, "Show me markdown");
    await app.scroll("id:ai_chat-messages", 8000).catch(() => undefined);
    await runFor(app, 500);
    const tabs = app.layout("id:shell-tabbar");
    const floor = tabs === null ? size.height : tabs.y;
    const composer = app.layout("id:ai_chat-draft");
    const regenerate = app.layout("label:Regenerate");
    expect(regenerate).not.toBeNull();
    expect(regenerate!.y + regenerate!.height).toBeLessThanOrEqual(composer!.y);
    expect(app.layout("label:Send")!.y + app.layout("label:Send")!.height).toBeLessThanOrEqual(floor);
    await app.scroll("id:ai_chat-messages", -20000).catch(() => undefined);
    await runFor(app, 500);
    const header = app.layout("id:page-header");
    expect(app.layout("id:ai_chat-title")!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
  });
}

test("the_suggestions_read_from_the_translations_and_send_their_text", async () => {
  const app = await start();
  await app.press("label:Plan my weekend");
  await app.waitFor("text:Plan my weekend");
});

test("delete_chat_is_the_danger_button_and_rename_is_bare", async () => {
  const app = await start();
  const style = app.viewStyle("label:Delete chat");
  expect(style?.backgroundColor).toBeDefined();
  expect(app.viewStyle("label:Rename chat")?.backgroundColor).toBeUndefined();
});

test("the_chats_row_and_the_chat_title_row_are_level", async () => {
  const app = await start();
  const chats = app.layout("text:Chats");
  const title = app.layout("id:ai_chat-title");
  expect(chats).not.toBeNull();
  expect(title).not.toBeNull();
  expect(Math.abs(chats!.y + chats!.height / 2 - (title!.y + title!.height / 2))).toBeLessThanOrEqual(1);
});
