# screens-app-pages requests

Battery mode: nothing here was compiled or run. Type checks only (tsgo).

- services/auth: done by screens-app-pages. Label, availability, reasonText, providerName and storeText now live in src/services/auth/providers.ts; the local copies are deleted.
- to services (file reads): `src/showcase/errors/fs.tsx` imports `readFile` from "fs/promises" directly. Please offer a read helper that returns an AppError so screens do not touch node modules.
- to scaffold (app/pages.ts): `src/pages/home/view.tsx` and `src/pages/items/mod.tsx` reach `src/app/pages.ts`, which imports the screen modules. The cycle is safe today because the use is inside functions, but split the table of pages if it grows.
- to shell: the tutorial overlay binds `right`, `enter`, `left`, `escape` through `keymap.bind` while it is open. Confirm those key names are valid keystrokes on every target.
- to ui: `Button` takes `size` values small, medium, large only. Confirm this is the intended set for the screens.

## Blocked after the nsh test run (not in screens-app-pages' area)

- services/http (owner): network stubs from open({network}) do not reach the app's requests. Sign-in OIDC discovery, the connectivity probe and telemetry sends fail with "The request could not be made". Diagnostics has a PROBE detail in networkFailure that someone added while debugging.
- platform (nsh.json): the error playground's missing-file read is denied: "not granted by capabilities.fs.read". Declare the read capability or accept the denial in the test.
- store/config (migrate): migrate keeps display_name/name as "" for the diagnostics config tests (config_migration_roundtrip, migrate_maps_schema_zero_fields).
- store/crash: with no data dir the error playground shows no crash count; the diagnostics crash relaunch shows no pending report.
- shell: keymap rejects "mod+10" (numberedPages), which breaks the desktop vision runs.
- vision screenshots need `nsh test --target` on a real platform; headless runs stop at the screenshot.
- settings updates: the FakeUpdater lives in the test process, so the app never sees its phases. Needs a test-side control path from the services/updater owner.


## Round 2 (after the coordinator's message)

- nsh.json `capabilities.host`: the settings updater test reads the fake updater's state back through `host.post("updater.state", ...)` (tests/settings_app.tsx). The app is denied: "nsh/host: `updater.state` is not granted: add it to capabilities.host in nsh.json". Until it is granted, the two updates tests in tests/settings.test.tsx fail. Owner: platform (nsh.json).
- tests/vision/settings.test.tsx expects `text:Mock User` after sign-in. No file in src, i18n or legacy contains "Mock User"; the signed-in account shows "ada" (Provider: Email and password). Decision for the orchestrator: the expectation or the app's name.
- tests/vision/diagnostics.test.tsx: after Dismiss, `text:/Test error from Diagnostics/` stays because the EVENTS card lists the `app.error` event "Test error from Diagnostics. Dismiss it when read. (diagnostic)". The assertion is unchanged; the card behaviour is the question.
- tests/vision/items.test.tsx (phone): the app opens on "Item 3" before any step runs, with fresh storage for app.config. The restore source is not app.config (store/nav restoreLastRoute reads config.lastRoute, but a fresh storage still restores). Owner: store/nav or the engine's state; not fixed.
- A Rust build break in ext/starter-native (controls.rs:179, `plain`) stopped nsh test runs for a while; it is another agent's file and it has cleared since.
