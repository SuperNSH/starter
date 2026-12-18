# TSX migration: scaffold report

State at hand-off, later than this report: see `HANDOFF.md` (translations done, nsh 0.10.1, `ext/starter-media` added, the macOS run still unproven).


## Battery mode: macOS run not finished (UNVERIFIED, battery)

- Coordinator order: laptop on battery, no cargo, nsh check/build/test or --target runs until power returns.
- Attempt: `nsh test --target macos tests/smoke/zz-shot.test.tsx` with nsh 0.10.1 (`/Users/hmziq/.local/bin/nsh --version` = 0.10.1 (b799cb0)).
  - Progress: the describe build got past the earlier `unresolved import app_starter_media` failure. `ext/starter-media/src/lib.rs:13` now has `#[native_module("starter-media")]`, and "Built 6 Rust crates" printed. The run then stopped at "Building the development host for macOS…".
  - Ended with exit 144 when the battery order killed it. No PNG was saved. Logs: `nsh-test-macos-skeleton-3.log` (first try, exit 144 after 40 s, waiting on `.nsh/rust/.describe.lock`) and `nsh-test-macos-skeleton-3.raw.log` (second try, same stop point).
  - Result: the upgrade fix in `docs/upstream-issues.md` ("NSH 0.10", nsh-testing/nsh-dev E0004) is NEITHER proven NOR disproven. The describe step no longer fails with E0004, but the host was never built and no test ran. UNVERIFIED (battery).
  - The temporary test `tests/smoke/zz-shot.test.tsx` was deleted again; nothing of it is left in the tree.
- Still needed, once power is back: rerun the exact command above with no `nsh add` during the build, open the two PNGs (`macos-skeleton-home.png`, `macos-skeleton-settings.png`) and describe them here. The test file is the one in HANDOFF.md step 2 (the screenshot test; it is a new test, so the break step is: change the expected settings summary text to a wrong string and log the failing output as `break-<n>.log`).
- Type check: no tsgo binary was found under `~/.nsh`, `~/.cache` or `.nsh` (`find -iname "*tsgo*"` is empty), so no type check was run this session. The last `nsh check` before battery mode (earlier this session) reported 4 errors in ui's area, not the scaffold's: `src/ui/Carousel.tsx:29`, `src/ui/Collapse.tsx:52`, `src/ui/Dock.tsx:30` (`class` not in the props type) and `tests/ui_controls_app.tsx:87`. UNVERIFIED now, and they belong to ui.
- Rust changes by scaffold in this step: none. Not compiled (battery): nothing to list.
- Gates deferred (battery): `just check`, `just test`, `just smoke`, `just rules`, `nsh build` for this step are UNVERIFIED (battery). The earlier logs in this folder are from before this step.

## Battery follow-ups (coordinator request)

- Moved the 87 `multiuser.*` keys (not "about 120") out of `locales/errors.en.yml` and `errors.zh-CN.yml` into `locales/multiuser.en.yml` and `locales/multiuser.zh-CN.yml`. Key names unchanged; both pairs have the same 87 keys; `rules.mjs` passes the locale-pair rule.
- `nsh.json` `capabilities.fs.read` gained `packages/remote-screen/.nsh/delivery`; write grant unchanged (`${dataDir}` only).
- `node scripts/rules.mjs`: ok. No `nsh` build or test run (battery). The nsh.json change and the locale move are UNVERIFIED by a build (battery).

## Smoke tests: verify pass (battery over)

- tests/smoke/app.test.tsx: 3 passed with a 1280x800 setup. Coordinator reverted that setup change; the committed phone-size test is the real state, and "Home" missing there is a shell bug (sent to shell). Log test-app.test.tsx.log is from the reverted setup and is superseded: re-run needed.
- tests/smoke/controls.test.tsx: 0 passed, 1 failed. Cause is the forms screen: id:forms-scroll never shows (REQUESTS: screens-query-forms). Log: test-controls.test.tsx.log.
- tests/smoke/pages.test.tsx: 0 passed, 1 failed. Stops at the Data page: the feed row never shows (REQUESTS: screens-query-forms). The later pages (items-row-1 and the rest) were not reached. Log: test-pages.test.tsx.log.
- Breaks: break-2.log (root test back at the phone size: fails with text:Home never shown), break-3.log (shell test presses a missing id: fails). Both restored byte-identical.
- tsc --noEmit: 2 errors, both outside scaffold (gallery theme_tokens.tsx:40, overlays dialog.tsx:87; REQUESTS sent). Rules: ok.
