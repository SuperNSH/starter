# Requests from screens-imaging-motion (battery mode)

Every need below is for another area. Nothing here was edited outside this agent's folders.

## to media
- `starter-media` does not export `Bitmap` in the generated `.nsh/types/starter-media.d.ts` yet (only Dsp, Meter, Clip, Live, Synth partly). The image editor imports `Bitmap` in src/showcase/image_editor/state.ts, pixels.ts, panels.tsx and tests/image_editor.test.tsx. Regenerate with `nsh check` once on power.
- Add `Bitmap.copy()`. The editor copies its working image with `bitmap.crop(0, 0, w, h)` until then (same pixels).
- Confirm the decode error for a non-PNG input: the editor maps message `"not a PNG"` to "not a PNG or JPEG" (src/showcase/image_editor/panels.tsx `reason`). A stable error code (for example `NOT_PNG`) would be safer.
- Confirm `Bitmap.adjust(adj)` returns a new Bitmap and that `Adjust` accepts a plain object with all seven fields.

## to nsh (test harness)
- Confirm `App.enabled`, `App.layout`, `App.clipboard`, `App.onPick` and `open({ storage, modules })` exist on the headless App as the tests use them.
- Confirm that `open({ modules: { "fs/promises": { writeFile } } })` replaces only `writeFile` for the app, and that other imports of `fs/promises` (services/logging.ts) keep working in that test.
- Confirm how a headless test reads a fixture: tests/image_editor.test.tsx and tests/floating.test.tsx read `tests/fixtures/*` with `readFile` from `fs/promises`, relative to the repo root.

## to nsh (base / canvas / images)
- `Text` has no `numberOfLines` prop in this type set. The image editor's history rows cannot clamp to one line. A line-limit prop on `Text` would restore the legacy `number_of_lines(1)`.
- The Canvas context has `ellipse`, `rect`, `strokeRect` and `fillRect`, but no `setLineDash` and no `fillText`. The crop border is drawn solid and its size label is a Text view.
- Confirm that `Image src` takes a `data:image/png;base64,...` URL. The editor shows its working image that way, because TSX has no raw RGBA image source.
- Confirm `Canvas` responder props (`onStartShouldSetResponder`, `onResponderGrant/Move/Release/Terminate`) and a way to claim touches as the legacy `claim_touches(on_start)` / `keep_touches` did.

## to desktop (floating)
- Confirm that the `Window` component works in the headless desktop harness (popped-out palettes, `floating-tools` window id, click-through and level switches). The floating tests assume it does.

## to ui
- None blocking. src/ui `SliderControl` takes a `Signal<number>` (used by the image editor and as-is by the others).


## to platform (nsh.json capabilities): withdrawn
No nsh.json request. The JPEG fixtures are compiled into tests/fixtures/jpegs.ts, as legacy did with include_bytes!.

## to desktop (floating)
- Confirm that the `Window` component works in the headless desktop harness (popped-out palettes, `floating-tools` window id, click-through and level switches). The floating tests assume it does.

## to ui
- None blocking. src/ui `SliderControl` takes a `Signal<number>` (used by the image editor and as-is by the others).


## to platform (nsh.json capabilities)
- tests/image_editor.test.tsx `picked_jpegs_open_baseline_and_progressive_upright` reads `tests/fixtures/photo.jpg` and `photo-progressive.jpg` with readFile. Failure: "filesystem read of `tests/fixtures/photo.jpg` is not granted by capabilities.fs.read" (nsh-core-0.10.1/src/access.rs:2538). nsh.json grants fs.read only to `${dataDir}` and `packages/remote-screen/.nsh/delivery`. Fix: add `tests/fixtures` to capabilities.fs.read, or name another allowed route. The assertion is kept unchanged.

## to desktop (floating): resolved
- Cause: on desktop headless, the app host root is hidden once any Window exists (nsh-testing-0.10.1/src/headless/mod.rs:727-729). Content must sit under a root `<Window id="main">`, as nsh's engine tests and tests/sign_in_app.tsx do. tests/floating_app.tsx now mounts the page under `<Window id="main">`. 23/23 pass.
