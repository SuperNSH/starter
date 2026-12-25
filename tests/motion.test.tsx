import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";
import { rowsMoved } from "../src/showcase/motion/drag";
import { settling } from "../src/showcase/motion/swipe";

async function runFor(app: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await app.clock!.runFor(Math.min(250, left));
}

function start(reducedMotion = false): Promise<App> {
  return open("./motion_app.tsx", { platform: "ios", width: 390, height: 844, clock: {}, reducedMotion }).then(
    async (app) => {
      await app.waitFor("text:Springs, tweens, layout animations and native gestures");
      return app;
    },
  );
}

test("the_page_shows_every_section", async () => {
  const app = await start();
  for (const title of [
    "Reduced motion",
    "Spring and tween",
    "Composites",
    "Transitions",
    "Layout animations",
    "Swipe to dismiss",
    "Drag and drop",
    "Pan, pinch and rotation",
    "Scroll-linked header",
    "Pan activation",
    "Shared element",
  ]) {
    await app.waitFor(`text:${title}`);
  }
});

test("a_spring_settles_at_its_target_and_stays", async () => {
  const app = await start();
  await app.press("text:Play to 240");
  await app.waitFor("text:Rest 240 · finished");
  await runFor(app, 2000);
  expect(app.shows("text:Rest 240 · finished")).toBe(true);
  await app.nativeEvent("id:motion-spring-preset", "change", { index: 1 });
  await app.press("text:Play to 0");
  await app.waitFor("text:Rest 0 · finished");
});

test("a_tween_reports_the_same_settled_position", async () => {
  const app = await start();
  await app.nativeEvent("id:motion-spring-kind", "change", { index: 1 });
  await app.press("text:Play to 240");
  await app.waitFor("text:Rest 240 · finished");
});

test("a_swipe_recovers_and_a_fling_dismisses_the_row", async () => {
  const app = await start();
  await app.drag("id:Beta", { x: 30, y: 0 });
  await app.waitFor("text:/^Beta recovered/");
  expect(app.shows("id:Beta")).toBe(true);
  await app.drag("id:Beta", { x: -240, y: 0 });
  await app.waitFor("text:/^Beta dismissed/");
  await app.waitFor("id:Beta", { state: "gone", timeout: 2000 });
  await app.press("label:Delete Gamma");
  await app.waitFor("text:/^Gamma dismissed/");
  await app.waitFor("id:Gamma", { state: "gone", timeout: 2000 });
});

test("restoring_brings_the_dismissed_rows_back", async () => {
  const app = await start();
  await app.drag("id:Alpha", { x: -240, y: 0 });
  await app.waitFor("text:/^Alpha dismissed/");
  await app.press("role:button[Restore rows]");
  await app.waitFor("id:Alpha");
});

test("a_drop_moves_the_item_in_the_data", async () => {
  const app = await start();
  await app.waitFor("text:Order: One · Two · Three · Four");
  await app.drag("id:Two", { x: 0, y: 64 });
  await app.waitFor("text:Order: One · Three · Two · Four");
  await app.drag("id:Two", { x: 0, y: -64 });
  await app.waitFor("text:Order: One · Two · Three · Four");
});

test("the_layout_section_records_its_new_order", async () => {
  const app = await start();
  await app.press("role:button[Reverse]");
  await app.waitFor("text:Reversed — order 5 · 4 · 3 · 2 · 1");
  await app.press("role:button[Shuffle]");
  await app.waitFor("text:Shuffled — order 1 · 2 · 3 · 5 · 4");
});

test("a_route_flip_leaves_after_the_exit_and_enters", async () => {
  const app = await start();
  await app.press("label:Route A — alpha");
  await app.waitFor("text:Route B — beta");
  await app.waitFor("text:Route A — alpha", { state: "gone", timeout: 2000 });
  await app.press("label:Route B — beta");
  await app.waitFor("text:Route A — alpha");
});

test("the_transform_readout_follows_the_drag_and_resets", async () => {
  const app = await start();
  await app.drag("id:transform-card", { x: 40, y: -20 });
  await app.waitFor("text:Drag 45 pt · scale 1.00× · angle 0°");
  await app.press("role:button[Reset]");
  await app.waitFor("text:Drag 0 pt · scale 1.00× · angle 0°");
});

test("the_header_demo_scrolls_to_rest_and_back", async () => {
  const app = await start();
  await app.scroll("id:header-scroll", 600);
  await app.waitFor("text:At rest at 600");
  await app.scroll("id:header-scroll", -600);
  await app.waitFor("text:At rest at 0");
});

test("pan_activation_hands_the_scrubber_the_horizontal_drag", async () => {
  const app = await start();
  await app.waitFor("text:0 grants · idle");
  await app.dragAndHold("id:scrub-pad", { x: 80, y: 0 });
  await app.waitFor("text:/^1 grant · scrubbing at/");
  await app.drop();
  await app.waitFor("text:/^1 grant · scrubbed to/");
  await app.drag("id:scrub-pad", { x: 0, y: 60 });
  await app.waitFor("text:/^1 grant · scrubbed to/");
});

test("the_shared_card_swaps_its_two_ends", async () => {
  const app = await start();
  await app.press("text:Open the card");
  await app.waitFor("text:Close the card");
  await runFor(app, 2000);
  expect(app.shows("text:Open the card")).toBe(false);
  await app.press("text:Close the card");
  await app.waitFor("text:Open the card");
});

test("a_composite_stagger_runs_to_its_end", async () => {
  const app = await start();
  await app.press("role:button[Stagger]");
  await app.waitFor("text:Stagger finished");
  await app.press("role:button[Sequence]");
  await app.waitFor("text:Sequence finished");
  await app.press("role:button[Pulse twice]");
  await app.waitFor("text:Keyframes finished");
});

test("calm_motion_makes_the_composites_instant", async () => {
  const app = await start();
  await app.press("text:Calm motion on this page");
  for (const [button, name] of [
    ["Stagger", "Stagger"],
    ["Sequence", "Sequence"],
    ["Pulse twice", "Keyframes"],
  ]) {
    await app.press(`role:button[${button}]`);
    expect(app.shows(`text:${name} instant`)).toBe(true);
  }
});

test("reduced_motion_swaps_the_springs_for_instant_states", async () => {
  const app = await start(true);
  await app.press("text:Reveal the drawer");
  await app.waitFor("text:Instant 0");
  await app.press("text:Play to 240");
  await app.waitFor("text:Instant 240");
  expect(app.shows("text:Rest 240 · finished")).toBe(false);
});

test("the_calm_preference_swaps_the_springs_without_the_system_setting", async () => {
  const app = await start();
  await app.press("text:Calm motion on this page");
  await app.press("text:Play to 240");
  await app.waitFor("text:Instant 240");
});

test("a_cancelled_pan_recovers_whatever_its_fling", () => {
  expect(settling(-400, false)).toBe("dismiss");
  expect(settling(-60, false)).toBe("open");
  expect(settling(-10, false)).toBe("recover");
  expect(settling(-400, true)).toBe("recover");
  expect(settling(-60, true)).toBe("recover");
});

test("a_cancelled_drag_moves_no_row", () => {
  expect(rowsMoved(64 * 2.2, false)).toBe(2);
  expect(rowsMoved(64 * 2.2, true)).toBe(0);
});

