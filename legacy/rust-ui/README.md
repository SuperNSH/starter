# nsh-starter, the Rust reference

The Rust UI of nsh-starter 1.1.0, frozen on NSH 0.9.0. It is the spec for the TSX port at the repo
root: port the behaviour, the strings (`i18n/`) and the tests (`tests/<screen>.rs`) from it. It is
not developed further. It builds, runs and tests on its own.

It needs nsh 0.9.0. No 0.9 install remains on this Mac (2026-12-19); put one first on PATH to run it.

## Run

```sh
cd legacy/rust-ui
nsh run   # with nsh 0.9 first on PATH
```

`nsh run --help` lists the other targets.

## Test

```sh
cd legacy/rust-ui
# with nsh 0.9 first on PATH
cargo fmt --all -- --check
cargo clippy --all-targets -- -D warnings
cargo test --no-fail-fast      # about 22 minutes and 51 GB under target/
cargo test --test glass        # one suite
```

The tests need the `nsh` CLI, `packages/remote-screen` at the repo root (`../../packages/remote-screen`:
one suite publishes its `App.tsx`, the Remote screen reads its `.nsh/delivery/state.json`), and the
sibling checkouts `query` and `form` next to the repo. Without them the signed-package test skips itself.

## Layout

```text
Cargo.toml, Cargo.lock   the crate, its own [workspace]
.cargo/config.toml       the wasm32 rustflags
src/                     the app (see AGENTS.md for the map)
i18n/                    en and zh-CN strings
themes/                  theme.json and the palette presets
assets/                  icon, fonts, the media the showcase plays
nsh.json, nsh.lock       what nsh reads at run time
tests/<screen>.rs        one suite per screen, plus shell, architecture and the rest
AGENTS.md                the map and rules tests/architecture.rs checks
```

## Known state (2026-12-18)

`cargo fmt --check` and `cargo clippy --all-targets -- -D warnings` are clean. `cargo test`: 752 passed,
3 ignored, 4 failed, all in `tests/glass.rs`, where the `shell-pane` node is not found in the test
screen's layout. `docs/evidence/tsx/legacy/HANDOFF.md` at the repo root has the logs and the next steps.
