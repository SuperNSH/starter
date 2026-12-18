import { expect, open, test, type App } from "nsh/test";
import type { PickFile } from "nsh/test";

async function app(): Promise<App> {
  const opened = await open("..", { platform: "linux", width: 1024, height: 2400, clock: {} });
  await opened.waitFor("text:Home");
  await opened.press("id:page-shaders");
  await opened.waitFor("text:Shader lab");
  return opened;
}

function line(opened: App, prefix: string): string {
  return opened.texts().find((text) => text.startsWith(prefix)) ?? "";
}

async function runFor(opened: App, ms: number): Promise<void> {
  await opened.wait(ms);
}

const bytes = (text: string): Uint8Array => Uint8Array.from(text, (c) => c.charCodeAt(0));

test("every_demo_compiles_and_shows_its_stage", async () => {
  const opened = await app();
  for (const name of ["Plasma", "Fractal", "Ripple", "Raymarch"]) {
    await opened.press("text:" + name);
    await opened.waitFor("text:" + name + " · WGSL");
    expect(opened.shows("did not compile")).toBe(false);
  }
});

test("the_clock_runs_pauses_and_restarts", async () => {
  const opened = await app();
  await opened.waitFor("text:t 0.0 s · 1× · playing");
  await runFor(opened, 1000);
  await opened.waitFor("text:/^t 1\\.0 s · 1×/");
  await opened.press("id:shaders-play >> text:Pause");
  await opened.waitFor("text:/· paused$/");
  const paused = line(opened, "t ");
  await runFor(opened, 2000);
  expect(line(opened, "t ")).toBe(paused);
  await opened.press("text:Restart");
  await opened.waitFor("text:t 0.0 s · 1× · paused");
});

test("speed_scales_the_clock", async () => {
  const opened = await app();
  await opened.waitFor("text:t 0.0 s · 1× · playing");
  await opened.press("text:2×");
  await runFor(opened, 1000);
  expect(line(opened, "t ").startsWith("t 2.0 s · 2×")).toBe(true);
});

test("a_slider_drag_changes_a_parameter", async () => {
  const opened = await app();
  await opened.waitFor("text:Scale 6");
  await opened.drag("label:Scale", { x: 120, y: 0 });
  expect(line(opened, "Scale ")).not.toBe("Scale 6");
});

test("the_fractal_zooms_pans_and_switches_to_julia", async () => {
  const opened = await app();
  await opened.press("text:Fractal");
  await opened.waitFor("text:Mandelbrot · center -0.500, 0.000 · zoom 1.0×");
  await opened.press("text:Zoom in");
  await opened.waitFor("text:/zoom 1\\.5×$/");
  await opened.drag("id:shader-stage", { x: -80, y: 0 });
  const moved = line(opened, "Mandelbrot");
  expect(moved.includes("center -0.500")).toBe(false);
  await opened.press("label:Julia set");
  await opened.waitFor("text:/^Julia · /");
  await opened.press("text:Reset view");
  await opened.waitFor("text:Julia · center -0.500, 0.000 · zoom 1.0×");
});

test("the_ripple_follows_the_touch", async () => {
  const opened = await app();
  await opened.press("text:Ripple");
  await opened.waitFor("text:Touch at 0.50, 0.50");
  await opened.drag("id:shader-stage", { x: 100, y: 40 });
  expect(line(opened, "Touch at")).not.toBe("Touch at 0.50, 0.50");
});

test("the_model_viewer_counts_each_models_triangles", async () => {
  const opened = await app();
  await opened.waitFor("text:Cube · 8 vertices · 12 triangles");
  await opened.waitFor("text:/^drawn 6 · /");
  await opened.press("text:Icosahedron");
  await opened.waitFor("text:Icosahedron · 12 vertices · 20 triangles");
  await opened.press("text:Pyramid");
  await opened.waitFor("text:Pyramid · 5 vertices · 6 triangles");
});

test("dragging_orbits_the_camera", async () => {
  const opened = await app();
  await opened.waitFor("text:/yaw 34° · pitch 23° · distance 4\\.0$/");
  await opened.drag("id:shaders-model-view", { x: 60, y: 20 });
  const camera = line(opened, "drawn ");
  expect(camera.includes("yaw 34°")).toBe(false);
  expect(camera.includes("pitch 23°")).toBe(false);
  await opened.press("text:Reset camera");
  await opened.waitFor("text:/yaw 34° · pitch 23°/");
});

test("wireframe_draws_every_face_and_auto_rotate_turns", async () => {
  const opened = await app();
  await opened.waitFor("text:/^drawn 6 · /");
  await opened.press("label:Wireframe");
  await opened.waitFor("text:/^drawn 12 · /");
  await opened.press("label:Auto-rotate");
  await runFor(opened, 1000);
  expect(line(opened, "drawn ").includes("yaw 34°")).toBe(false);
});

test("the_distance_slider_moves_the_camera", async () => {
  const opened = await app();
  await opened.waitFor("text:/distance 4\\.0$/");
  await opened.drag("label:Distance", { x: 150, y: 0 });
  expect(line(opened, "drawn ").endsWith("distance 4.0")).toBe(false);
});

test("an_opened_obj_shows_its_figures_and_a_bad_one_its_error", async () => {
  const opened = await app();
  const tetra = "v 0 0 0\nv 3 0 0\nv 0 2 0\nv 0 0 1\nf 1 3 2\nf 1 2 4\nf 1 4 3\nf 2 3 4\n";
  const answers: PickFile[] = [
    { name: "tetra.obj", data: bytes(tetra) },
    { name: "broken.obj", data: bytes("v 0 0\n") },
  ];
  opened.onPick((pick) => {
    expect(pick.filters.some((f) => f.extensions.includes("obj"))).toBe(true);
    const next = answers.shift();
    return next ? [next] : null;
  });
  await opened.waitFor("text:bounds 2.00 × 2.00 × 2.00");
  await opened.press("text:Open OBJ…");
  await opened.waitFor("text:tetra.obj · 4 vertices · 4 triangles");
  await opened.waitFor("text:bounds 3.00 × 2.00 × 1.00");
  await opened.press("text:Open OBJ…");
  await opened.waitFor("text:broken.obj did not parse: line 1: a vertex needs three numbers");
  await opened.press("text:Cube");
  await opened.waitFor("text:Cube · 8 vertices · 12 triangles");
});

test("the_frame_rate_follows_the_redraws", async () => {
  const opened = await app();
  await runFor(opened, 2000);
  await opened.waitFor("id:shaders-fps >> text:0 fps");
  await opened.press("label:Auto-rotate");
  await runFor(opened, 2000);
  const reading = opened.texts().find((text) => text.endsWith(" fps")) ?? "0 fps";
  expect(Number(reading.replace(" fps", "")) >= 30).toBe(true);
});
