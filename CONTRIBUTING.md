# Contributing to nsh-starter

## Setup

Follow [README.md](README.md) — nsh 0.11.0, the Rust targets, Xcode and the Android SDK, and `../nsh-query` and `../nsh-form` checked out beside this repo.

### Sibling libraries

`packages/remote-screen` imports `nsh-query` and `nsh-form` through `node_modules` symlinks to checkouts next to this repo. Either layout works: `../nsh-query` and `../nsh-form`, or the org layout without the prefix, `../query` and `../form`. Each checkout must be at its 0.2.0 layout or later (TypeScript in `tsx/`), with its npm dependencies installed (`bun install` in it).

`scripts/link-siblings.sh` makes the links (safe to rerun) and exits with a message naming the missing path when neither layout exists; `just test-tsx` and `just smoke` run it first. Without a sibling, `tests/remote_screen.rs` skips its signing test and prints the missing path instead of failing, but `nsh check` in `packages/remote-screen` still needs them.

[AGENTS.md](AGENTS.md) is the map of the source and the rules `just rules` checks; read it before changing anything. When several agents work at once, file areas are disjoint (its Ownership section): do not edit files outside your area, including other areas' tests.

## The gates

No check is weakened, skipped or deleted to get a pass. Everything green before you call the work done:

```sh
# Rust gate
cargo fmt --all -- --check
cargo clippy --all-targets -- -D warnings
cargo test

# TSX gate (repo root)
nsh check
nsh build          # fix every warning it prints
nsh test tests/smoke/app.test.tsx
nsh test tests/smoke/pages.test.tsx

# TSX gate (packages/remote-screen), same three commands in that directory
```

`just check`, `just test` and `just test-tsx` run these; `just rules` runs the architecture rules alone. `just smoke` is the whole-tree headless gate. Real-input smoke runs go per target: `nsh test --target macos|ios|android` (web passes only what exists on the web; list the rest in `docs/STATUS.md`).

`nsh build` and `nsh check` are not interchangeable. A typo in a `nsh.json` capability key does not fail: `nsh build` prints `warn nsh.json: capabilities.<key>, not granted` and still exits 0 (shown on 0.5.0: `docs/evidence/project/nsh-0.5.0/phase7-fact-capability-typo-0.5.0.log`). Read the `nsh build` output when you touch capabilities; the exit code will not tell you.

## Test rules

- Tests go through the UI: open the app or page, press, type, assert on screen. No reaching into internals that a real user could not touch.
- **Manual clock.** No real time and no real network in tests. Anything async runs against a manual/fake clock — a test that waits on wall time took 13.7 s and 18 ms on a manual clock here; take the 18 ms.
- **Seen to fail.** Every new test is seen to fail once, by breaking the code on purpose, before it counts as coverage. A test that never failed proves nothing about what it detects.
- No real accounts, credentials or billing, anywhere. Fixtures with obviously fake values live under `fixtures/`.
- Screenshots and logs you save as evidence go under `docs/evidence/<area>/`, and you look at every PNG you save — a screenshot nobody looked at proves nothing.
- Keep tests fast enough to run on every change; the headless runner gives each test its own engine.

## Doc standards

- Prose reads like a competent human wrote it: direct, concrete, no marketing filler. No "seamless", no "leverage", no rule-of-three padding.
- Code comments are 1-2 lines and state a non-obvious constraint — why the code is shaped this way, a workaround, an invariant. Never narrate the next line. Never explain a diff in code; that belongs in the commit message.
- Dead code is deleted, not commented out. No speculative abstractions; write the second implementation when the second use case exists.
- Every API name in docs is verified against nsh 0.11.0 (`nsh <cmd> --help`, the `.nsh/types` declarations, or the crate source). Never invent an API.
- `docs/STATUS.md` stays current: what is done, what was verified how (command + evidence path), what is unverified. A claim with no evidence is unverified.

## Commits

Conventional Commits (`feat:`, `fix:`, `docs:`, ...), subject under 72 characters, body explaining why. The orchestrator commits for parallel builds; humans commit their own work.

## When a library misbehaves

If `nsh-query` or `nsh-form` has a bug, do not fork or patch them: write it up in [docs/upstream-issues.md](docs/upstream-issues.md) with a reproduction and a workaround, and work around it in your area.
