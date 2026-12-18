# screens-canvas requests

to native: `Shaders.check(source)` from "starter-native" (wraps nsh-core `Shader::compile`) is used by `lab.tsx` and `tests/shaders_model.test.tsx`. Its `message` is shown as the error text; confirm it is the same text legacy showed (`ShaderError` Display). The export is not in `.nsh/types` until a real `nsh check` regenerates them.

to native: confirm TSX event and prop names used by the canvas screens: `onPressDown`, `captureKeys` string names (`"+"`, `"ArrowLeft"`, `"Delete"`), `focusable`, `ViewRef.focus()` on Canvas, and that `onPinch`/`onWheel` deltas are in points or lines as documented.

to native: confirm `PickedFile.file` (a `File`) has `text()`, for the OBJ opener in shaders.

to ui: confirm that returning `true` from `onResponderGrant` on a Canvas claims the gesture from an enclosing scroll view (bezier, shapes, world board, shared board, shader stage, model viewer depend on this). If a claim prop exists, name it.

to media: none needed from media now; the canvas Image and Video props used are typed (Image: src, placeholder, blurRadius, fadeDuration, objectFit; Video: src, paused, muted, repeat, controls, onLoad, onProgress, onError).


to shell: pages lose their state when the window crosses the desktop breakpoint. `desktop()` is width >= 700 on desktop platforms, 900 otherwise (`src/shell/host.ts:19-21`), and `src/shell/Shell.tsx:103` swaps the whole tree with `<If when={desktop()} else={<PhoneShell />}>`, so the page under it remounts. In the canvas screen, Sketch's strokes are lost on `setViewport(760, 3200)` (test `the_drawing_survives_a_re_layout`; legacy keeps them). Need: keep the page mounted across the swap, or keep the page's state from re-creating on a width change.


Update: withdrawn. Legacy rebuilds the page at the breakpoint too (`legacy/rust-ui/src/shell/mod.rs:40`), so the canvas now keeps its strokes in `src/showcase/canvas/state.ts`, and the re-layout test passes without any shell change.
