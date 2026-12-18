# Upstream issues

Bugs and sharp edges found in the sibling libraries `nsh-query` and `nsh-form` while building this app. Both repos are read-only for us: if something here blocks you, work around it in your area and add a row below with a reproduction and the workaround. Do not fork or patch the libraries.

Format: one row per issue — what breaks, how to reproduce it, the workaround this app uses, and whether it is still open. When the library fixes one, move it to the fixed list with the version that fixed it.

## Open

None in `nsh-query` or `nsh-form`. NSH's own sharp edges are under the version headings below.

## NSH 0.10

Found while moving the UI to TSX (2026-12-18). Paths are in the crates.io sources under `~/.local/share/cargo/registry/src/*/`.

- **`ToastStack` writes signals while a toast is being built.** A `<Toast>` mounted inside `<ToastStack>` after the stack's first render makes debug builds warn "a signal was written in a component body". `children_each` in `nsh-base-0.10.0/src/toast/stack.rs:212-222` calls `next.replace(key + 1)` and `items.update(..)` while the child's body runs. 0.10.1 has the same code.
  - Reproduction, with no app code: a button sets a signal, `<Each>` renders `<Toast transitionStatus>` inside `<ToastStack>`, and the first press warns. A plain `<View>` in its place is silent, and so is a toast present from the first render.
  - Workaround: none needed. The warning is debug-only, and the toasts show and leave correctly (`tests/ui.test.tsx`).
  - Open.
- **`nsh test --target <platform>` does not build with the 0.10.0 CLI.**
  - The 0.10.0 CLI pins its own crates to 0.10.0, but `nsh-testing` 0.10.0 takes `nsh-dev` under a caret, and that resolves to 0.10.1. 0.10.1 adds `TestStep::PressButton` (`nsh-dev-0.10.1/src/protocol.rs:661`), so `nsh-testing-0.10.0/src/agent.rs:2146` fails with E0004.
  - Headless tests are unaffected.
  - Workaround: install nsh-cli 0.10.1. Verification is pending.
- **Two sibling NSHMs make `nsh build` warn.** `nsh-microphone/native` (`NativeRecorder` and its members) and `nsh-secure-storage/native` (`NativeSecureStorage` and its members) export items without doc comments.
  - Those repos are read-only here, so `just check` filters exactly these two warnings and fails on any other.
  - Open, in `../microphone` and `../secure-storage`.
- **`nsh-oauth2` 0.3.0 asks for `nsh-core ^0.9`.** No 0.10 release exists. nsh rewrites its manifest to `nsh-core =0.10.0` in the generated workspace, and the crate builds for macOS and for `aarch64-apple-ios` (`docs/evidence/tsx/scaffold/cargo-check-ios-nsh-oauth2.log`). Android is unverified.
- **Children passed through a spread.**
  - Children that reach a host element only through a spread are dropped.
  - When the spread still carries `children` and they are also passed explicitly, each child component is created twice. The first copy is dropped without cleanup.
  - Found by the ui agent's tests. Not yet reduced to a minimal reproduction, so unverified as an nsh bug rather than a misuse.
  - Workaround: `split(props, [...ownKeys, "children"])`, then render `{own.children}`.
- **A context Provider reads its `value` once** (nsh-js `dom.rs` `provider_run`). It may be by design. Workaround: put an accessor in the context.

## NSH 0.9.0

- **`nsh test --target web` does not compile.** `nsh-testing` 0.9.0 on crates.io marks `Screen::chain` (`src/screen.rs:3128`) `cfg(not(target_arch = "wasm32"))` and calls it on every target, so a Rust app's web tests stop at E0599. NSH's next commit (24aaed6, the v0.9.0 tag) removes the line but is not on crates.io. CI's web smoke job applies that one line to a checksummed copy (`tools/ci/patch-nsh-testing.sh`); on a machine without it the command still fails. Delete the script with NSH 0.9.1. Open.

## NSH 0.4.0

Re-checked against the 0.5.0 sources after that move (2026-11-11); not re-run on a device since. The entry still marked Open is unverified since, not confirmed.

- **Android ignores a parent's `overflow_hidden` for a child moved by `bind_translate_x`.** The translated child draws past the clip. Workaround: `src/showcase/motion/reduced.rs` hides the drawer at opacity 0 while it rests shut. Open.

## NSH 0.6.0

Checked against the 0.6.0 sources and a device run on 2026-11-19.

- **A date picker is a bottom sheet on touch screens.** `nsh-base/src/date_picker.rs` shows the popup at the trigger on desktops and a sheet at the bottom on phones and tablets, and applies `popup_style` to both. The first port gave the sheet a fixed 320 pt width, so on Android it hung at the screen's lower left (`docs/evidence/project/nsh-0.6.0/device/android-controls/forms-date-light.png`). That was this app's style, not a bug: `styled_date_picker` now sets full width and top corners on touch. Fixed here.
- **Device model and reading text aloud are still not exposed.** `Environment` in `nsh-core/src/platform.rs` has no model field, and `nsh-core/src/speech.rs` is recognition only. The Device and Platform pages say so.
- **`nsh test --target web` is not slow per page.** The 30 s a page was this repo's smoke test scrolling a Home that does not scroll at desktop width; each page takes about 2 s. Fixed here (`tests/smoke/pages.test.tsx`).
- **The `nsh test` build prints `warn the status bar is not granted`** for an app that declares `capabilities` without `statusBar`. The app does not use the status bar, so it stays undeclared.

## Known constraints (not bugs, but they bite)

These come from NSH itself and shape how the libraries are used here; `docs/PROMPT.md` "Facts that bite" is the full list.

- `Signal::update` needs `T: Clone`. State machines holding non-cloneable user types pair `stored(..)` with a version signal (see `~/fo/nsh-query/crates/nsh-query/src/tracked.rs` for the pattern nsh-query ships).
- A component's signals are disposed when its `cleanup` runs: reading one there panics. Capture what cleanup needs in an `Rc<Cell<..>>`, and use `create_root` for an owner that outlives the component (nsh-query uses this for caches and in-flight writes).

## Fixed

- **iOS: a canvas stroke swiped its page back** (a responder that blocks native gestures, `claim_touches`, lost to the stack's swipe back). [longbridge/nsh#1757](https://github.com/longbridge/nsh/pull/1757) fixed it on 2026-11-13; read in the pull request, not re-run on a device.
- **The dev APK was about 3 GB** (unstripped debug `libnsh.so` for three ABIs). NSH 0.9.0 strips debug info from the libraries a dev install packs (`nsh-cli/src/rust_app.rs`, `install_stripped`); read in the source, not measured.
- **`nsh-platform-ios` 0.4.0 does not build from crates.io.** `src/lib.rs:45` has `#[path = "../../nsh-platform-macos/src/speech.rs"]`, a path that exists in NSH's workspace but not in the registry, where the directory is `nsh-platform-macos-0.4.0`. `nsh test --target ios` and `nsh run --target ios` fail with "couldn't find file ... nsh-platform-macos/src/speech.rs". Workaround on this machine: a symlink in the cargo registry, `~/.cargo/registry/src/index.crates.io-*/nsh-platform-macos -> nsh-platform-macos-0.4.0`. **Fixed in 0.5.0**: `nsh-platform-ios-0.5.0/src/lib.rs` has no `#[path]` any more, and `cargo check --lib --target aarch64-apple-ios-sim` passes on 0.5.0 (`docs/evidence/project/nsh-0.5.0/phase3-check-aarch64-apple-ios-sim.log`). The registry symlink only served 0.4.0 and is no longer needed by this repo; it was left in place because the cargo registry is shared.

### A TS test cannot type into an AlertDialog's text field (0.10.1)

`App.onDialog`'s handler returns only a button label or `null` (`nsh-testing-0.10.1/src/module.rs:3131`), mapped to `DialogAnswer::Press` or `Dismiss` (`module.rs:3560-3561`). The Rust harness has `DialogAnswer::TypeAndPress` (`headless/mod.rs:302`), but no TS test can reach it. `tests/gallery_parts.test.tsx` › `the_alert_dialog_confirms_insists_dismisses_and_takes_text` keeps legacy's rename step (`legacy/rust-ui/tests/gallery/feedback.rs:109-114`) and fails there until the binding takes `{ text, button }`.

### nsh-query: TS `useMutation` puts no mutation in the cache until `mutate` (Rust's did at hook creation)

Legacy's `use_mutation_with_context` (Rust nsh-query) built an idle mutation when the hook was created, so devtools listed `anonymous: idle, 0 retries` at mount (`legacy/rust-ui/src/showcase/query_lab/mutation.rs:21`). The TS port follows TanStack: `MutationObserver.mutate` is the only caller of `MutationCache.build` (`../query/tsx/vendor/query-core/mutationObserver.js:139`). `src/showcase/query_lab/mutation.tsx` builds one idle mutation at mount to keep legacy's devtools view. The two implementations should agree.

### NavStack transitions cannot follow an app's animation setting (0.10.1)

`NavStackProps` (`.nsh/types/nsh/base.d.ts:7078-7091`) has no `animated`, duration or curve prop, and no push option carries one, so Settings ▸ Animation (Snappy, Natural, Off) cannot reach page transitions. The shell's own motion (sidebar, panes, sheets) follows it through `motionMs`. The test API cannot observe a page transition either.
