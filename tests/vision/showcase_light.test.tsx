// The gpui-starter parity screens in the light appearance on a desktop:
// each opens from the sidebar, shows its marker and is captured.
// Run: `nsh test --target macos tests/vision/showcase_light.test.tsx`.
// Headless runs pass with the captures skipped (they draw nothing).
import { expect, open, test } from "nsh/test";

const SCREENS: Array<{ key: string; marker: string }> = [
  { key: "infinite_canvas", marker: "id:ic-board" },
  { key: "multiuser", marker: "id:mu-board" },
  { key: "shaders", marker: "text:Shader lab" },
  { key: "image_editor", marker: "id:editor-stage" },
  { key: "analytics", marker: "text:Refund rate" },
  { key: "music", marker: "id:music-bar" },
  { key: "audio", marker: "id:audio-waveform" },
  { key: "ai_chat", marker: "id:ai_chat-draft" },
  { key: "tutorial", marker: "text:Take the tour" },
  { key: "errors", marker: "text:Everything this page raised, newest first." },
  { key: "query_lab", marker: "text:Stale time and refetch" },
  { key: "system", marker: "id:system-clock-digital" },
  { key: "floating", marker: "id:floating-canvas" },
];

test("the parity screens open in the light appearance", async () => {
  const app = await open("../..", { clock: {}, colorScheme: "light", width: 1280, height: 800 });
  await app.waitFor("text:Home");
  for (const screen of SCREENS) {
    await app.press(`id:nav-${screen.key}`);
    await app.waitFor(screen.marker);
    try {
      await app.screenshot(`docs/evidence/showcase/light/${screen.key}.png`);
    } catch (error) {
      // Headless draws nothing: captures are for real targets.
      if (!String(error).includes("needs a real platform")) throw error;
    }
  }
  expect(SCREENS.length).toBe(13);
}, 120_000);
