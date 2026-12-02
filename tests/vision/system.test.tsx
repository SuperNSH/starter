// The System page on a real target: the machine's own values (reads
// only; brightness through DisplayServices), the Bluetooth and Focus rows
// left unpressed so no privacy prompt appears, then the notch floater and the desktop clock each switched on,
// captured and switched off at once, and a popped-out palette made
// click-through and topmost, captured and closed.
// Run: `nsh test --target macos tests/vision/system.test.tsx`.
// Headless runs pass with the captures skipped (they draw nothing).
import { expect, open, test } from "nsh/test";

const OUT = "docs/evidence/showcase/system";

async function capture(shot: () => Promise<Uint8Array>) {
  try {
    await shot();
  } catch (error) {
    // Headless draws nothing: captures are for real targets.
    if (!String(error).includes("needs a real platform")) throw error;
  }
}

test("the system page reads the machine and its floaters open and close", async () => {
  const app = await open("../..", { width: 1280, height: 900 });
  await app.waitFor("text:Home");
  await app.press("id:nav-system");
  await app.waitFor("id:system-clock-digital");
  await app.wait(1500);
  // The readouts as this machine reports them, for the record.
  console.log(app.texts().join(" | "));
  await capture(() => app.screenshot(`${OUT}/controls.png`));

  // The gated rows wait for a press that this test never makes.
  expect(app.count("label:Show Bluetooth")).toBe(1);
  await app.waitFor("id:system-dnd");
  await app.scroll("id:system-scroll", 420);
  await app.wait(400);
  console.log(app.texts().join(" | "));
  await capture(() => app.screenshot(`${OUT}/controls-gated.png`));
  await app.scroll("id:system-scroll", -420);

  if (app.count("role:switch[Notch floater]") > 0) {
    await app.press("role:switch[Notch floater]");
    await app.wait(600);
    await app.press("role:switch[Notch floater]");
  }
  await app.press("role:switch[Desktop clock]");
  await app.waitFor("id:system-desktop-clock >> text:/^Open/");
  expect(app.windowIds()).toContain("system-clock");
  await app.wait(400);
  await capture(() => app.window("system-clock").screenshot(`${OUT}/desktop-clock.png`));
  await app.press("role:switch[Desktop clock]");
  await app.waitFor("id:system-desktop-clock >> text:Closed");

  await app.press("id:nav-floating");
  await app.press("label:Pop out Tools");
  await app.waitFor("text:Tools: in its own window");
  await app.press("role:switch[Click-through]");
  await app.press("role:switch[Always on top]");
  await app.waitFor("text:Popped-out windows: presses pass through, above every app");
  await app.wait(400);
  await capture(() => app.window("floating-tools").screenshot(`${OUT}/popped-tools.png`));
  await app.press("role:switch[Click-through]");
  await app.press("role:switch[Always on top]");
  await app.press("text:Reset layout");
  await app.waitFor("text:/^Tools: (at|closed)/");
  expect(app.windowIds()).not.toContain("floating-tools");
}, 240_000);
