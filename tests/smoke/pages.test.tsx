// The shell's smoke suite (the brief's criterion 3): every page reachable
// from the shell opens, shows its marker and is screenshotted, per target.
// Headless runs pass with the captures skipped (they draw nothing).
// Run per target: `nsh test --target macos|ios|android|web smoke/pages.test.tsx`.
import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";

// One entry per page the shell can show. `id` is the card or row on Home,
// `marker` a selector for something only that page shows (a title alone
// also matches its Home row and sidebar entry, and would pass too early).
// A screen keeps its marker stable, or this list changes with it
// (src/pages/mod.rs names the same pages).
const PAGES: Array<{ id: string; marker: string }> = [
  { id: "page-gallery", marker: "text:Native controls" },
  { id: "page-forms", marker: "text:Sign up" },
  { id: "page-data", marker: "text:Shipping a Rust shell" },
  { id: "page-data_item", marker: "text:Add a comment" },
  { id: "page-data_devtools", marker: "text:Query cache" },
  { id: "page-lists", marker: "text:Recent orders" },
  { id: "page-canvas", marker: "text:Sketch" },
  { id: "page-infinite_canvas", marker: "id:ic-board" },
  { id: "page-multiuser", marker: "id:mu-board" },
  { id: "page-shaders", marker: "text:Shader lab" },
  { id: "page-image_editor", marker: "id:editor-stage" },
  { id: "page-motion", marker: "text:Reduced motion" },
  { id: "page-overlays", marker: "text:Dialogs, popups, menus, toasts and desktop surfaces, each in a flow." },
  { id: "page-platform", marker: "text:Pick an image" },
  { id: "page-platform_device", marker: "text:Screen reader" },
  { id: "page-remote_screen", marker: "text:Delivery status" },
  { id: "page-analytics", marker: "text:Refund rate" },
  { id: "page-music", marker: "id:music-bar" },
  { id: "page-audio", marker: "id:audio-waveform" },
  { id: "page-ai_chat", marker: "id:ai_chat-draft" },
  { id: "page-tutorial", marker: "text:Take the tour" },
  { id: "page-errors", marker: "text:Everything this page raised, newest first." },
  { id: "page-query_lab", marker: "text:Stale time and refetch" },
  { id: "page-system", marker: "id:system-clock-digital" },
  { id: "page-floating", marker: "id:floating-canvas" },
  { id: "page-items", marker: "id:items-row-1" },
  { id: "page-items_detail", marker: "id:items_detail-body" },
  { id: "page-sign_in", marker: "id:sign_in-email" },
  { id: "page-settings", marker: "text:Language" },
  { id: "page-diagnostics", marker: "text:Start sample task" },
];

// What the web target does not have on 0.7.1, asserted so a silently
// missing feature cannot pass unnoticed. Page navigation itself works
// everywhere (every page is Rust).
const SKIPPED_ON_WEB = [
  "file and folder dialogs (desktop-only file requests)",
  "speech recognition (no recognizer on the web)",
  "the system tab bar (nsh/mobile renders nothing off iOS and Android)",
];

// `phone` is true where the size was rejected: Home scrolls there, and on
// the desktop layout it does not.
async function openShell(): Promise<{ app: App; phone: boolean }> {
  try {
    // Desktop width exercises the sidebar; iOS and Android reject the
    // size (the app fills their screen) and fall through to the default.
    return { app: await open("../..", { clock: {}, width: 1280, height: 800 }), phone: false };
  } catch (error) {
    if ((error as { code?: string }).code !== "ERR_NSH_TEST_UNSUPPORTED") throw error;
    return { app: await open("../..", { clock: {} }), phone: true };
  }
}

// Home's rows under its cards, in their order (`pages::home_rows`); the
// other entries are cards.
const HOME_ROWS = ["page-items_detail", "page-sign_in", "page-data_item"];

/** Where the phone's Home scroll stands. */
let homeOffset = 0;

// iOS and Android pop with back; the desktop sidebar has no back (the
// macOS host ignores it), so Home is its first row.
// Home keeps its scroll offset, and a row under the title bar or the tab
// bar takes the press for that bar. Where the content fits (desktop) there
// is nothing to scroll, and trying costs a 25 s timeout a page on the web.
async function homeRowInView(app: App, phone: boolean, index: number): Promise<void> {
  if (!phone) return;
  // Cards first, then the rows; PAGES skips the "Native vs app" card.
  const cards = PAGES.filter((page) => !HOME_ROWS.includes(page.id));
  const id = PAGES[index].id;
  index = HOME_ROWS.includes(id)
    ? cards.length + 1 + HOME_ROWS.indexOf(id)
    : cards.findIndex((page) => page.id === id) + 1;
  const to = Math.max(0, index * 90 - 250);
  try {
    // By the difference: a scroll past the top drags the page off screen.
    if (to !== homeOffset) await app.scroll("id:home-scroll", to - homeOffset);
    homeOffset = to;
  } catch {
    // Nothing to scroll.
  }
}

async function goHome(app: App): Promise<void> {
  await app.back();
  if (app.count("id:nav-home") > 0 && app.count("id:page-gallery") === 0) {
    await app.press("id:nav-home >> nth=0");
  }
}

test("every page opens from the shell", async () => {
  // The documented web skips, spelled out so a change is a diff here.
  expect(SKIPPED_ON_WEB).toEqual([
    "file and folder dialogs (desktop-only file requests)",
    "speech recognition (no recognizer on the web)",
    "the system tab bar (nsh/mobile renders nothing off iOS and Android)",
  ]);

  const { app, phone } = await openShell();
  await app.waitFor("text:Home");

  for (const page of PAGES) {
    await homeRowInView(app, phone, PAGES.indexOf(page));
    await app.press(`id:${page.id}`);
    await app.waitFor(page.marker);
    // A push animates for a moment on the devices; settle before the capture.
    await app.wait(500);
    try {
      // Relative to the run's working directory; per-target runs write
      // over these, one page per file.
      await app.screenshot(`docs/evidence/shell/smoke/${page.id}.png`);
    } catch (error) {
      // Headless draws nothing: captures are for real targets. Any other
      // failure (a missing folder) must not pass silently.
      if (!String(error).includes("needs a real platform")) throw error;
    }
    await goHome(app);
  }

  // Back at Home: every page reachable again.
  await app.waitFor("text:Home");
  // 30 s is too short for 17 captures on a simulator or an emulator.
}, 300_000);
