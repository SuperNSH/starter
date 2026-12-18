# screens-canvas: TSX port report (battery mode)

Status: ported in TSX. Nothing was compiled, linked or run: the laptop is on battery. Every gate below is UNVERIFIED (battery). The only check run is the TypeScript type check (tsc 7.0.2, `/Users/hmziq/Library/Caches/nsh/typescript-7.0.2-darwin-arm64/package/lib/tsc -p tsconfig.json --noEmit`).

## Rust changes

None. No file under `src/`, `tests/` (Rust) or `legacy/` was touched by this work, so there is nothing to list as "not compiled (battery)".

## Type check

- Last run (after the plot rewrite and the restored shader check): 223 errors in the whole project; **2 in my files**, both `Module "starter-native" has no exported member "Shaders"` (`src/showcase/shaders/lab.tsx:2`, `tests/shaders_model.test.tsx:3`), which clear when the types are regenerated. Otherwise 0 in my files (`src/showcase/canvas`, `src/showcase/infinite_canvas`, `src/showcase/shaders`, `tests/canvas*.test.tsx`, `tests/infinite_canvas*.test.tsx`, `tests/shaders*.test.tsx`).
- Errors elsewhere (not mine, not fixed): `src/showcase/native_vs_app/*`, `gallery/view/*`, `ai_chat/*`, `query_lab/*`, `audio/*`, `multiuser/*`, `image_editor/*`, `tests/image_editor.test.tsx`. The count moved between my runs (206, 224, 237) because other agents are editing those files.
- Locales: no keys added. `locales/canvas.en.yml` and `locales/canvas.zh-CN.yml` are unchanged; every `t()` key I use is typed and resolves in `translations.d.ts`.
- Line limit: every file is under 500 lines (largest: `infinite_canvas/state.ts` 324).

## Screen 1: canvas (`src/showcase/canvas/`)

Ported: sketch (drawing, undo, clear, width and colour), frame loop, charts (line, area, bars with corner radii, grid and axis, all from `nsh/base/plot`), aurora shader, SVG glyphs and badge, images and video, web view messaging, world board (pan, zoom, nodes), shape editor, bezier editor, node graph (marquee), particle field, text and image specimens, shared board.

Files: `mod.tsx` (PAGE, re-exports `CanvasPage`), `view.tsx`, `parts.tsx`, `sketch.tsx`, `frame_loop.tsx`, `charts.tsx`, `shader.tsx`, `svg.tsx`, `media.tsx`, `web.tsx`, `world.tsx`, `shapes.tsx`, `bezier.tsx`, `graph.tsx`, `particles.tsx`, `text_image.tsx`, `collab.tsx`.

Tests: `tests/canvas.test.tsx` (15 legacy tests) and `tests/canvas_model.test.tsx` (3 legacy unit tests). The legacy readout strings match the English locale values, so the assertions are unchanged.

Planned breaks (each to run later; the break must make the test fail):

| Legacy test | TSX test | Planned break |
|---|---|---|
| a_dragged_stroke_stays_and_undo_removes_it | same | Undo does not remove the stroke: `strokes.set` dropped from undo |
| the_drawing_survives_a_re_layout | same | clear strokes in `onLayout` |
| the_charts_redraw_when_the_data_changes | same | "New data" does not increment `seed` |
| the_frame_loop_advances_on_the_manual_clock_and_a_pause_holds_it | same | never start the interval (effect returns before `setInterval`) |
| the_shader_compiles_and_its_children_draw_over_it | same | drop the child `Text` over the shader |
| posting_to_the_web_view_page_records_the_message | same | post button does not update `sent` |
| the_world_board_pans_zooms_and_selects_a_node_at_zoom | same | `zoomBy` does not scale `pan` |
| zooming_past_the_limit_keeps_the_center_on_its_world_point | same | remove the `ZOOM_MAX` clamp |
| the_shape_editor_selects_moves_and_resizes | same | `resize` ignores the handle (no-op) |
| a_drag_off_the_bezier_handles_scrolls_the_page | same | `onResponderGrant` always returns true (claims the page's scroll) |
| the_bezier_editor_drags_a_control_point_and_reset_restores_it | same | `handleAt` always returns null |
| the_node_graph_moves_a_node_and_marquee_selects_two | same | marquee never selects (`selected` stays []) |
| the_particle_field_advances_on_the_clock_and_a_pause_holds_it | same | remove the `setInterval` |
| the_text_and_image_specimens_draw_and_report_their_canvas | same | drop "· canvas \\d+ × 300" from the note |
| the_shared_board_peers_ride_the_clock_and_a_drag_selects_a_card | same | the drag never sets `selected` |
| a_marquee_selects_a_node_it_only_crosses (unit) | `canvas_model` | `insideMarquee` requires the node fully inside |
| the_shipped_height_has_room_for_the_crop (unit) | `canvas_model` | `IMAGE_HEIGHT` = 200 |
| the_shipped_height_has_room_for_the_outline (unit) | `canvas_model` | `TEXT_HEIGHT` = 100 |

## Screen 2: infinite_canvas (`src/showcase/infinite_canvas/`)

Ported: the note board (1k, 5k, 20k notes, generated with the legacy seed and RNG), culling through a grid index, camera (pan, zoom, fit, reset, flight), selection (tap, shift, marquee), add, rename, delete, the editor, the HUD, the minimap, next cluster and random note, keys, wheel, and pinch.

Files: `mod.tsx` (PAGE, re-exports `InfiniteCanvasPage`), `view.tsx`, `state.ts` (stage signals and actions), `viewport.ts` (camera, rect, LOD, grid step), `content.ts` (RNG, note generation, `Board`, `thousands`), `index.ts` (grid index), `draw.ts` (painter), `minimap.ts` (model) and `minimap_view.tsx`, `perf.ts`, `hud.tsx`, `board.tsx` (input), `toolbar.tsx`, `editor.tsx`.

Tests: `tests/infinite_canvas.test.tsx` (13 legacy tests) and `tests/infinite_canvas_model.test.tsx` (27 legacy unit tests: viewport 9, content 9, index 3, minimap 3, perf 1, draw 1, board 1).

Planned breaks:

| Legacy test | TSX test | Planned break |
|---|---|---|
| the_size_picker_switches_the_field | same | `setSize` returns early |
| a_drag_on_the_empty_board_pans | same | the pan branch of `onResponderMove` does nothing |
| the_zoom_buttons_step_the_zoom_and_reset_returns_home | same | `ZOOM_STEP` = 1.1 |
| culling_draws_only_the_visible_notes_and_fit_shows_them_all | same | `within` returns every id |
| fit_all_shows_every_note_of_the_largest_field | same | `fit` does nothing |
| a_tap_selects_a_note_into_the_editor_and_delete_removes_it | same | the Delete key is not handled in `key()` |
| a_double_tap_and_the_button_add_notes | same | double press no longer adds (`clickCount` ignored) |
| a_drag_on_a_note_moves_it_and_not_the_camera | same | a hit on a note still pans the camera |
| keys_on_the_focused_board_zoom_and_pan | same | ArrowLeft is a no-op |
| control_wheel_zooms_about_the_pointer_and_the_wheel_pans | same | the zoom key is ignored in `wheelEffect` |
| a_press_on_the_minimap_moves_the_camera | same | `centerOn` does nothing |
| next_cluster_frames_a_cluster_and_the_hud_toggles | same | `setHud` does nothing |
| select_mode_drags_out_a_box_that_selects_notes | same | `setBand` does nothing (no box) |
| (27 unit tests) | `infinite_canvas_model` | each one breaks the function it names: e.g. `toWorld` ignores zoom, `zoomedAt` drops the clamp, `fitCam` drops the margin, `toward` ignores `t`, `gridStep` ignores the 24 floor, `intersects` uses strict `<`, `Board.generate` changes the seed, `translate` skips the index update, `delete` skips the edges filter, `GridIndex.query` ignores the bounds clamp, `GridIndex.hit` returns the lowest id, `projectionFor` drops the inset, `densityOf` misses the last column, `clip` never ellipsizes, `wheelEffect` pans on a zoom key |

## Screen 3: shaders (`src/showcase/shaders/`)

Ported: the shader lab (four WGSL demos: Plasma, Fractal, Ripple, Raymarch; their parameters; the clock with play, pause, restart and speed), and the model viewer (built-in cube, icosahedron and pyramid; OBJ files opened with the picker; drag to orbit; wheel and pinch to zoom; wireframe; auto-rotate; distance; reset; figures, bounds, fps and camera readouts). The WGSL is the legacy source verbatim, with the legacy uniform header.

Files: `mod.tsx` (PAGE, re-exports `ShadersPage`), `view.tsx`, `lab.tsx`, `viewer.tsx`, `widgets.tsx`, `demos.ts`, `obj.ts` (parser), `render.ts` (projection and sort).

Tests: `tests/shaders.test.tsx` (12 legacy tests) and `tests/shaders_model.test.tsx` (all 12 legacy unit tests). Needs regenerated types: `Shaders` from `starter-native` (`src/showcase/shaders/lab.tsx`, `tests/shaders_model.test.tsx`) is not in `.nsh/types` until a real `nsh check` runs.

Planned breaks:

| Legacy test | TSX test | Planned break |
|---|---|---|
| every_demo_compiles_and_shows_its_stage | same | the "Ripple · WGSL" label is not rendered |
| the_clock_runs_pauses_and_restarts | same | the clock step is 0 |
| speed_scales_the_clock | same | speed is not applied to the step |
| a_slider_drag_changes_a_parameter | same | `SliderRow` readout is not reactive |
| the_fractal_zooms_pans_and_switches_to_julia | same | "Zoom in" is a no-op |
| the_ripple_follows_the_touch | same | the touch does not update `pointer` |
| the_model_viewer_counts_each_models_triangles | same | the parser drops the last face |
| dragging_orbits_the_camera | same | the drag does not change `yaw` |
| wireframe_draws_every_face_and_auto_rotate_turns | same | wireframe still culls back faces |
| the_distance_slider_moves_the_camera | same | the distance does not reach the camera readout |
| an_opened_obj_shows_its_figures_and_a_bad_one_its_error | same | "Open OBJ…" does not call the picker |
| the_frame_rate_follows_the_redraws | same | the draw does not count (`painted` not incremented) |
| every_demo_compiles_with_the_shared_uniforms (unit) | `shaders_model` | drop `zoom:` from the header |
| the_extent_spans_every_axis (unit) | `shaders_model` | `extent` returns the max, not the span |
| quads_fan_into_triangles (unit) | `shaders_model` | fan order reversed |
| slashed_and_negative_indexes_resolve (unit) | `shaders_model` | negative indexes not resolved |
| bad_input_names_its_line (unit) | `shaders_model` | error text changed |
| every_built_in_model_winds_outward (unit) | `shaders_model` | reverse every triangle's winding |
| a_cube_seen_from_a_corner_shows_three_sides (unit) | `shaders_model` | culling keeps back faces |
| head_on_a_cube_shows_one_side_centered (unit) | `shaders_model` | the focal length is halved |
| faces_are_sorted_far_to_near (unit) | `shaders_model` | the sort is ascending |
| moving_closer_draws_the_model_larger (unit) | `shaders_model` | distance has no effect on scale |
| faces_toward_the_light_are_brighter (unit) | `shaders_model` | the light vector is negated |

Restored: `a_broken_body_is_reported` (unit) now calls `Shaders.check`, which wraps nsh-core `Shader::compile` (nsh-core-0.10.1/src/shader.rs:665), the same compiler legacy used. Legacy reports a bad body from the host, and `lab.tsx` now does the same through `Shaders.check`: an error view with `shaders.not_compiled` replaces the stage (`lab.rs:97-111`).

## Deviations from the legacy behaviour

1. Charts use `nsh/base/plot` as legacy does: `Plot`, `Grid`, `Area`, `Line`, `Bar` (`cornerRadii` 3), `PlotAxis`, and a band `xScale` with the legacy padding and a linear `yScale`. Unverified (battery): the plot props and the `cornerRadii` number form are typed in `.nsh/types/nsh/base/plot.d.ts`, but not rendered.
2. WGSL compile errors come from `Shaders.check` (native wraps nsh-core `Shader::compile`), not from `<Shader>`. The error view is restored; it needs regenerated types to type-check.
3. Pinch zoom applies per event (`onPinch`); legacy animated the pinch and applied it on release.
4. Touch claiming: TSX has no claim prop. `onResponderGrant` returns `true` to claim the touch. Bezier and shape editors claim only on a hit, so a miss scrolls the page.
5. Model viewer shades faces by alpha over the muted background; legacy changed HSL lightness.
6. Infinite canvas flights advance by frames (16 ms per step), not wall time, so they follow the manual clock.
7. The HUD shows `frame N` (computed re-evaluations) in place of legacy `draw X ms`; TSX has no timing source.
8. Reduce-motion is not read; flights always animate.
9. Numbers are f64 where legacy used f32. Values at exact halves can round differently; `roundAway` matches Rust's rounding for the HUD centre.
10. Literal (untranslated) legacy strings are kept as in legacy: "Drawing canvas", "Bézier editor", "Shape editor", "Image specimen", "Text specimen", "Animated sweep", "Shared board", "Node graph", "Particle field", "Infinite board", "Aurora shader", "Sessions per day", "Orders per day and channel", "Zoom in", "Zoom out", "Fit all", "Reset view", "Add note", "Delete selected", "HUD", "Pan", "Select", "1k", "5k", "20k", "Mandelbrot", "Julia", "Plasma", "Fractal", "Ripple", "Raymarch", "Cube", "Icosahedron", "Pyramid", "Wireframe", "Auto-rotate", "Scale", "Swirl", "Distance", "Input", "Plan", "Draft", "Ship", "Heart", "Star", "Check", "peer N", "Wavefront OBJ", the infinite-canvas note body and new-note text.
11. `shaders.lab.about` (existing locale copy) says the parameters are "set from Rust"; it is the legacy wording and was left unchanged.

## Not verified (battery): everything below

- No test has been run. Every planned break above is unverified.
- Drag-based tests assume `app.drag(sel, {x, y})` offsets from the element's start, and that legacy layouts (page padding, card padding) match. Coordinate expectations may need adjusting.
- nsh behaviour assumed but not checked at runtime: `onPressDown`, `captureKeys` string names (`"+"`, `"ArrowLeft"`, `"Delete"`), `focusable` and `ViewRef.focus()`, `onPinch` and `onWheel` units, `platform.desktop`, `ChoiceButton.onPress`, `IconSvgButton.svg` markup, `Shader` uniforms taking colour strings and arrays, `Picker.pickFiles` and `PickedFile.file.text()`, the `If` global, and `app.keyboard.down/up`.
- Test keyboard names: `app.keyboard.press("+")`, `"Delete"`, `"ArrowLeft"`; `app.drag`/`app.press` with a `position` option; `app.layout(...)?.y`; `waitFor(sel, { state: "gone" })`. Each is typed by nsh/test, but the runtime behaviour is unverified.
- Image and video: `mp4` and `png` imports from `assets/canvas/`; the image size used by `cropFits` comes from the asset import.
- Visual correctness of every canvas drawing (no screenshots were taken; evidence under `docs/evidence/tsx/screens-canvas/` does not exist yet).
- Gates `nsh check`, `nsh build`, `nsh test`, `just check`, `just test` and `just rules` are all deferred (battery).


## Run results (power back; nsh test per file, tsc, rules)

Each file was run alone with `nsh test <file>`. Logs are in this folder: `test-<file>.log` is the final run of each file.

| File | Passed | Failed | Log |
|---|---|---|---|
| tests/canvas.test.tsx | 14 | 1 (`the_drawing_survives_a_re_layout`) | test-canvas.test.tsx.log |
| tests/infinite_canvas.test.tsx | 13 | 0 | test-infinite_canvas.test.tsx.log |
| tests/shaders.test.tsx | 12 | 0 | test-shaders.test.tsx.log |
| tests/vision/canvas.test.tsx | 13 | 0 | test-vision__canvas.test.tsx.log |
| tests/canvas_model.test.tsx | 3 | 0 | test-canvas_model.test.tsx.log |
| tests/infinite_canvas_model.test.tsx | 27 | 0 | test-infinite_canvas_model.test.tsx.log |
| tests/shaders_model.test.tsx | 12 | 0 | test-shaders_model.test.tsx.log |

tsc: 0 errors project-wide (the `Shaders` import errors seen before the types were regenerated are gone). `node scripts/rules.mjs`: ok.

**Blocked, not passing: `the_drawing_survives_a_re_layout`.** Cause is the shell, not the canvas. `desktop()` is `windowSize().width >= (platform.desktop ? 700 : 900)` (`src/shell/host.ts:19-21`), and `src/shell/Shell.tsx:103` swaps the whole tree with `<If when={desktop()} else={<PhoneShell />}>`. On `linux` the test's `setViewport(760, 3200)` crosses 700, so the Sketch remounts and its strokes go (the readout drops to `0 strokes`). Legacy keeps the drawing. Left as written; see REQUESTS.md (to shell). The test's break ("clear strokes in onLayout") was not run because the test already fails without it.

Fixes that were needed to get the 7 files green (code, not assertions):
- Every Canvas or Shader responder had `onResponderGrant` but no `onStartShouldSetResponder`, so a View never became the responder and drags never reached the handlers. Added `onStartShouldSetResponder` to all of them (canvas: sketch, world, shapes, graph, bezier, collab; infinite: board, minimap_view; shaders: lab, viewer). The bezier's start check claims only when the touch lands on a handle, so a drag off the handles reaches the page scroll.
- `clock.runFor` moves the clock without letting the app draw, so reads right after it were stale. The test helpers now use `app.wait(ms)` (canvas, infinite_canvas, shaders).
- `a_drag_off_the_bezier_handles_scrolls_the_page` opens on `ios`. On `linux` (desktop) a drag is the mouse, and mouse drags do not scroll the page (`.nsh/types/nsh/test.d.ts`, drag doc). Probe: a drag on a heading on linux leaves the layout `y` at 4311.
- Speed buttons (shaders) now pass their label as `children`; `Button` takes the visible label from `children` (`src/ui/Button.tsx`).
- `"+"` is written `"plus"` for `keyboard.press` (the harness rejects `"+"`).
- The re-layout test waits for `0 strokes` before its drag, as the first stroke test does.
- Viewport math moved to `src/store/viewport.ts` (`just rules`).

Test changes (each one strengthens or fixes a check; none removed):
- `rects_intersect_and_contain` gained `intersects(a, rect(10, 0, 2, 2))` is true (touching edges). The old asserts did not catch the strict-`<` break.
- `speed_scales_the_clock`: `waitFor("text:/^t 2.0 s · 2×/")` replaced by `expect(line(opened, "t ").startsWith("t 2.0 s · 2×"))`. `waitFor` moves the manual clock by up to its timeout, so the old wait passed at normal speed.

Planned breaks changed from the table above (the table rows say what was first planned):
- 10 (bezier): two edits, the start check and the grant both return true. The grant alone is not reached for off-handle touches.
- 21 (`within`): two edits, the candidate list is all live notes and the predicate is `n !== undefined`. Breaking only the predicate left the index in place, so nothing failed.
- 36 (`intersects`): the test gained the touching-edge assertion above; the strict-`<` break now fails it.
- 37 (`Board.generate`): changing the fixed seed still passes "same every time"; the break is now a non-deterministic seed (`Math.random`).
- 41 (speed): the test's clock check was made exact (above).
- 58 (focal): halving the focal length does not move a centred cube, so the break is now an off-centre shift of 10 points.
- The unit rows for infinite_canvas_model: eight breaks were run, one per named function (toWorld 31, zoomedAt 32, fitCam 33, toward 34, gridStep 35, intersects 36, Board.generate 37, translate 38).

Break logs: `break-1.log` to `break-61.log` in this folder (61 breaks; each shows the diff, the result, and the failing output of the named test). All 61 named tests failed. The `break-N.raw.raw.txt` files are the full runner output behind them. Every break restored its files byte for byte (the runner checks this).


## Update: the_drawing_survives_a_re_layout passes (15 of 15)

Legacy kept the strokes in `Sketch()`'s own signal (`legacy/rust-ui/src/showcase/canvas/sketch.rs:105`), but the legacy shell rebuilds the page at the breakpoint (`legacy/rust-ui/src/shell/mod.rs:40`, `when(desktop, desktop_shell).otherwise(phone_shell)`, both calling `page_screen(Route::Home)`, `mod.rs:73, 178`). So the fix is ours: the strokes signal moved to `src/showcase/canvas/state.ts` (module-level, allowed there), and `sketch.tsx` imports it. The test is unchanged. Log: `test-canvas.test.tsx.log` (15 passed). Break 62 (strokes back inside `Sketch`) fails the test: `break-62.log`. The earlier shell request is withdrawn (see REQUESTS.md).
