# Legacy (`legacy/rust-ui`) handoff

Agent: legacy. Written 2026-12-18 14:45 on the orchestrator's wrap-up call; it stands in for REPORT.md.
Toolchain for everything below: `PATH=$HOME/.nsh/bin:$PATH` (nsh 0.9.0), `cargo` 1.100.1 (the kache shim).

## Done

- `legacy/rust-ui` is its own workspace crate on nsh 0.9: `[workspace]` in `Cargo.toml`, its own
  `Cargo.lock`, `.cargo/config.toml`, `i18n/`, `themes/`, `assets/`, `nsh.json`, `nsh.lock`,
  `about.toml`, an `AGENTS.md` copy and `tests/fixtures`. Every `include_str!`, `include_bytes!`
  and `CARGO_MANIFEST_DIR` path in `src/` and `tests/` resolves to these copies (themes, nsh.json,
  fixtures, assets, i18n; `AGENTS.md` for `tests/architecture.rs`). Only the two paths below
  assumed the repo root.
- `tests/remote_screen.rs:71` reads `CARGO_MANIFEST_DIR/../../packages/remote-screen` (canonicalized).
  The sibling links (`../../../../query`, `../../../../form` from its `node_modules`) are unchanged.
- `src/showcase/remote_screen/delivery.rs` `state_path()` reads
  `../../packages/remote-screen/.nsh/delivery/state.json`, the record
  `packages/remote-screen/scripts/delivery.sh` writes.
- `tests/glass.rs`: the 6 compile errors are fixed. Chosen: finish round 2, not revert (a revert has
  no clean target: rounds 1 and 2 were never committed).
  - `style_of` was called with an extra `screen` argument.
  - nsh-core 0.9.0 `ViewStyle` has no `border_width` or `border_color`: it has
    `borders: Borders { widths: Edges<Points>, colors: [Color; 4] }` (`nsh-core-0.9.0/src/style.rs:658`).
    New helpers `border_width(style, width)` and `edge(style)`; `pane_card`, `pane_plain` and the
    macOS 15 capsule use them.
- The three edits as a diff: `edits.diff` in this folder.

## Verified (logs in this folder)

- `cargo fmt --all -- --check`: exit 0 (`cargo-fmt-check.log`, run after the debug probe was removed).
- `cargo clippy --all-targets -- -D warnings`: exit 0, no warning (`cargo-clippy.log`).
- `cargo test --no-fail-fast`: 45 suites, 752 passed, 4 failed, 3 ignored (`cargo-test.log`, 22 min wall).
  All 4 failures are in `tests/glass.rs`. The lib's 334 unit tests pass.
- `remote_screen` 2/2 ran in full: `$TMPDIR/nsh-starter-remote-60449` (13:50) holds `remote.nshpkg`
  and `revocations.json`, so the signed-package test did not skip.
- `cargo-check-initial-6-errors.log` is the state before the fix.

Not re-run after the last edit: the debug probe was appended to `tests/glass.rs` for one build
(`probe-shell-pane.log`), then removed. The file is now byte-identical to the version that build
compiled, and fmt was checked after the removal; clippy and the full test run were not repeated.

## In flight: round 2 of the glass work, 4 of 8 glass tests red

`src/` carries the whole round-2 change of `impl_audit_2.md`: the pane card `shell-pane`, the opaque
header `page-header`, no bevel (`page_ground`, `sidebar_bevel`, `glass_rim` and `panel_border_outer`
are gone), the capsule sidebar row, the status bar inside the pane, the `mix_oklab` wash.

Passing: `the_stored_style_beats_the_system_default`, `macos_before_26_blurs_what_is_behind_the_window`,
`high_contrast_forces_classic_and_linux_offers_no_glass`, `glass_frosts_the_dialog_card_on_macos`.

Failing: `classic_keeps_the_window_opaque` (glass.rs:289, `pane_bounds`),
`windows_glass_is_acrylic_under_a_wash_that_follows_the_setting` (:419),
`glass_frosts_the_palette_in_app_on_android_and_web` (:468),
`macos_opens_transparent_and_from_26_takes_liquid_glass` (:101, `wait_pane`: "the pane card never happened").

Known so far: every failure is the `shell-pane` node. `probe-shell-pane.log`: right after start,
`count("id:shell-pane")` is 1 on macOS 26, Windows 10 and Android, so the id is mounted and
`Screen::resolve` finds it. Yet `Screen::layout()` and the test's `node_of` give `None`; both read
`Screen::layout_nodes()` (`nsh-testing-0.9.0/src/screen.rs:1424`), which leaves out a view whose
`kind` is None and one that is a text span. The probe printed only the first 13 ids, so it did not
show whether `shell-pane` is missing from `layout_nodes()` or merely has other bounds than
`wait_pane` expects (x 240, y 8, right 1272, bottom 792).

## Remaining steps, in order

1. Print the `layout_nodes()` entry for `shell-pane` (id and bounds) on macOS 26 and Linux; fix
   `pane()` in `src/shell/mod.rs` or the test's lookup and numbers; reach 8 of 8.
2. See each changed assertion fail once against a deliberate break; logs as `break-<n>.log` here.
3. Re-run the gates with `PATH=$HOME/.nsh/bin:$PATH` and save the logs here:
   `cargo fmt --all -- --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test --no-fail-fast`.
4. `cargo test --test remote_screen -- --nocapture` once, to show the signed-package test prints no "skipped".
5. Drop the "Known state" paragraph of `legacy/rust-ui/README.md` once step 1 holds.
6. Not run by this agent: `nsh run` (it opens a window on this Mac), and the real-Mac evidence of
   `impl_audit_2.md` (`.audit/glass/glass.test.tsx`, PNGs), which is outside "compiling and passing".
7. `hc send t31g "legacy: done: <numbers>; details docs/evidence/tsx/legacy/HANDOFF.md"`.

## Agreed with other areas

- Nothing was promised. The crate needs from outside only `packages/remote-screen` at the repo
  root (`App.tsx` to publish, `.nsh/delivery/state.json` to read) and the sibling checkouts
  `/Users/hmziq/nsh/query` and `/Users/hmziq/nsh/form`, linked as `nsh-query` and `nsh-form`.
- It writes only gitignored outputs there: the two `packages/remote-screen/node_modules` symlinks
  (already present) and a folder under `$TMPDIR`. `nsh publish` did not touch `.nsh/out`.
- `tests/smoke`, `tests/trace` and `tests/vision` (TSX) were not copied; they stay at the root for
  their owners. The crate has no TSX suite.

## Traps

- `nsh` first on PATH is 0.4.0 (`/opt/homebrew/bin`). `tests/remote_screen.rs` runs `nsh` by name:
  without the 0.9 PATH it stamps the wrong runtime or fails.
- A full `cargo test` is 22 min wall and a 51 GB `target/` (45 test binaries near 385 MB each, with
  dSYM). Iterate with `cargo test --test glass <name> -- --nocapture` (2m20 per relink).
  `target/` is gitignored.
- `cargo check` rejects `--no-fail-fast`; only `cargo test` takes it.
- `ld: __eh_frame section too large` is a linker note on the debug test binaries, not a clippy warning.
- `nsh-testing` runs each test binary from `target/debug/build/nsh-starter/<hash>/out/`; the cwd is the crate root.
- `rust-i18n`'s locale is one value per process: language switches stay one per test file.
- The remote_screen status test overwrites `packages/remote-screen/.nsh/delivery/state.json` for
  under a second and restores it; a read in that window sees the fixture.
- `legacy/rust-ui/AGENTS.md` is the root's text frozen at 13:19. `the_map_names_every_folder` and
  the 500-line rule read it. It still names `just` recipes and `docs/` that are not in this folder.
- The pre-edit copies of the three files are in `/tmp/legacy-before/` (lost on reboot); `edits.diff` holds the changes.
