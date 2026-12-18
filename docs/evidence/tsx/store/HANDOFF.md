# store — handoff (agent t31w, stopped on battery, nsh 0.10.1)

Area: `src/store/`, `src/services/` (TSX ports of `legacy/rust-ui/src/{store,services}`), tests in `tests/store/`.
State at stop: `nsh check` clean for every file I own (last run before the battery stop; no edits after it).
No git writes were made. Scratch apps under /private/tmp/store-agent-scratch are disposable.

## Done (type-checked; behaviour verified only where a log says so)

Store: `config/{index,migrate,validation}.ts`, `appearance/{index,presets}.ts`, `nav.ts`, `undo.ts`, `eventBus.ts`,
`errors.ts`, `tasks.ts`, `inbox.ts`, `session.ts`, `update.ts`, `telemetry.ts`, `connectivity.ts`, `lifecycle.ts`,
`hotkey.ts`, `crash.ts`, `locale.ts`, `shell.ts`.
Services: `error.ts`, `id.ts`, `time.ts`, `manifest.ts`, `logging.ts`, `http.ts`, `telemetry/{index,otlp}.ts`,
`analytics.ts`, `monitoring.ts`, `connectivity.ts`, `capabilities.ts`, `system.ts`, `secrets.ts`, `microphone.ts`,
`speech.ts`, `validation.ts`, `fakeApi.ts`, `updater.ts`, `crashReport.ts`, `auth/{index,client,config,email,oauth,pkce,token,wire}.ts` + `providers.json`.
Config: `loadConfig()` (async, once at startup) → `load()` tracked / `peek()` untracked / `save()` sync write-through
(Storage writes chained in order, failures → `errors.reportError`), migration v0→v1→v2 with the legacy messages, quarantine.
Wire formats kept byte-compatible with the legacy JSON (snake_case in storage; `session.tokens`, `auth.demo`).

Verified with a saved log: `docs/evidence/tsx/store/run-first.log` — `nsh test tests/store/config.test.ts`
on 0.10.1: 10/10 (config_migration_roundtrip, migrate_maps_schema_zero_fields, schema_one_telemetry_never_becomes_remote,
a_partial_document_reads_real_defaults, a_newer_schema_is_refused, config_quarantine_and_lints, validation lints, write-through).

Run but NOT saved to a log (terminal only), results: eventBus 1/4, tasks 1/4, undo 3/4, errors 2/3 — all four
failures are test-side mistakes listed under "In flight"; the store behaviour on screen was right in each.
NOT RUN (unverified): session, telemetry, connectivity, crash, logging, services, shell test files.
Deliberate-break logs (`break-<n>.log`): none recorded yet — every test still needs to be seen failing once.
`nsh build` for my area: unverified (nsh check only). Rust gates: none of mine (no Rust in src/).

## In flight (fix these first, in tests/store only)

1. `tests/store/probes.ts`: `busProbe()` and `ringsProbe()` have side effects (publish/track) and run inside reactive
   row thunks, so they fire on every render. Run them once in `harness.tsx` `startup()` into signals (as `fakeApiResult`
   / `emailResult` already are). Then eventBus tests should pass unchanged except: the events row starts with the
   probe's `before|tick|after` — assert with the suffix (`/first\|second\|third$/`, and for the subscription test
   expect `before|tick|after|first|second|third|before|tick|after|first|second|third`).
2. `tests/store/tasks.test.ts`: regexes must include the task name: `/#\d+ sample (done|running)/`,
   `/#\d+ sample cancelled/g`. `a_task_outlives_the_screen_that_started_it` timed out although the row showed
   `#285 sample done`; re-check after the regex fix (suspect: the `waitRow` after `runFor`).
3. `tests/store/undo.test.ts` `diagnostics_actions_and_undo_labels`: legacy `push` records "Go to X" even when the
   route is already in the stack, so 3 pushes give 3 entries — change the expectation to `3 to undo, 0 to redo: Go to Diagnostics, Go to Diagnostics, Go to Diagnostics` (then pop → 4).
4. `tests/store/errors.test.ts` `error_surface_shows_and_dismisses`: after the second press there are 2 entries;
   the regex `^.*\|.*\|.*\(raised` demands 3 — use `/^[^|]*\|[^|]*\(raised/`.
5. `tests/store/logging.test.ts` `the_log_file_is_read_back_where_the_host_writes_one`: headless branch asserts
   `no log file` + `empty`; the real-file branch needs `nsh test --target macos tests/store/logging.test.ts`
   (fresh temp data dir per test, `process.logFile` set) — run it and save the output as evidence.

## Remaining steps, in order

1. Fix 1–4 above; run each file: `nsh test tests/store/<file>.test.ts` (one PATH per invocation; `nsh test tests/store`
   is refused as "no App.tsx"; `--filter` matches test names, not paths). Save each output under `docs/evidence/tsx/store/`.
2. Run the seven unrun files; fix what they find (likely candidates: session relaunch seeding through the
   `test.secrets` storage key, telemetry flush timing on the manual clock, crash temp dir `/tmp/nsh-starter-crash-<ts>`).
3. Break logs: one deliberate break per file (e.g. `migrate` returning `newConfig()`), run the file, save
   `docs/evidence/tsx/store/break-<n>.log` with the diff line and the failing output; revert the break.
4. `nsh build` with no warnings for the tree; then the `--target macos` logging test.
5. Report to t31g with the log paths.

## Agreed with other areas

- shell (t31x): nav shape `[HOME, ...pushed]` (`routes()`, `pushed()`, `stackState()`, `changed(routes)`, `replace(pushed)`,
  `open/restore/push/pop/truncate/pushChild/setPushesChildren/restoreLastRoute(linked)/flushLastRoute`);
  `src/store/shell.ts` with `sidebarOpen/toggleSidebar, sidebarRail/toggleRail/restoreRail, paletteOpen/openPalette/closePalette,
  exitPromptOpen/showExitPrompt/hideExitPrompt, exitArmed/armExit, commandBarRequests/requestCommandBar`;
  lifecycle getter is `currentPhase()` (+ `phaseName`, `watch`, `transition`, `eventOf`); `undo.Change` is a discriminated
  union `{kind:'nav'|'dark'|'palette'|'interfaceStyle'}`; `tasks.spawnTask(name, fn: (signal: AbortSignal) => …)` → `{id, cancel()}`, `cancelAll()`;
  `errors.reportError(e: AppError | string)`; crash delete is `crash.remove(id)` (`delete` is a JS keyword).
- scaffold (t31q): STARTUP order sent — `crash.install()`, the TOPIC_CONFIG_SAVED log subscription (so the migration
  write-back is logged), `await loadConfig()`, `locale.restore()`, shell steps, `shell.restoreRail()`, `lifecycle.watch()`,
  `nav.restoreLastRoute(hasPendingLink)`, `appearance.restore()`, `session.restore()`, `await update.checkAtLaunch()`,
  `crash.uploadAtLaunch()`. fs stays `${dataDir}`; logging writes no file of its own (engine `process.logFile`).
- native (t31s): `Crash` in `starter-native` exactly as used in `src/store/crash.ts` (install/setPhase/triggerTestPanic/
  report/write/pending/delete, `CrashReport` snake_case). Headless tests may stub it with
  `open(entry, { modules: { "starter-native": { "Crash.install": … } } })`.
- nsh-auth is NOT a dependency (scaffold kept nsh-oauth2): `services/auth` is a direct port over `fetch` + `OAuth2.openAuthSession`;
  email hashes are PBKDF2-SHA256 (`v2$…`), legacy argon2 `v1$` hashes of the demo account are re-seeded on first load.

## Traps found

- Module-level `effect()` runs and IS reactive (unowned); it returns void — no stop handle.
- Signal reads in a component body are untracked: harness rows are `[id, () => text]` thunks called inside `{text()}`.
- `app.accessibility("id:t-<row>")?.name` reads one Text row; there is no `app.text(selector)`.
- Headless: `process.dataDir/logFile/cacheDir` null; env is COLORTERM,LANG,TERM; `os.tmpdir()` absent; fs writes need a
  declared absolute root (none headless) — Rust `Crash.*` file IO is unsandboxed, so tests pass `/tmp/…` via storage key `test.dataDir`.
- Headless `platform.os` is `"ios"` (updater reads unsupported); use `open({ platform: "macos" })` for desktop paths.
- `crypto.subtle` PBKDF2 works (100k iterations ≈ 20 ms); `import crypto from "crypto"` has no `subtle` — use the global.
- An exported `Record` type shadows the global utility (renamed `LogRecord`); `a ?? throw x` is invalid syntax.
- JSON imports (`../../nsh.json`, `../../../themes/presets/*.json`) type-check and bundle; paths from `src/store/appearance/` are three levels deep.
- Legacy `nav.push` records "Go to X" even when the route is already pushed; `nav.changed()` records "Go back" only for native pops.
- `app.clock.runFor`: step in ≤250 ms increments; `console.*` lines from the app appear in the test output.
