# SuperNSH sibling libraries and NSH upstream: improvement plan

## Summary

The biggest blocker for the starter is release lag, not missing features. Most sibling crates moved to NSH 0.7.1 on master around 2026-11-25. Their only crates.io release is still 0.1.0, which requires `nsh-core ^0.6.0`. The starter therefore vendors `nsh-query`, `nsh-form`, `nsh-secure-storage` and `nsh-microphone` under `vendor/` (confirmed: `ls ~/nsh/starter/vendor`). Several siblings also expose their TypeScript through a `tsx/` symlink that points outside the crate, and that link breaks when the crate is copied. That is how the vendored copies lost their TS side.

On the NSH side, the gaps that come up repeatedly are:

- no public Rust WebSocket client (the `websocket` module is public but the runtime client is private)
- no image decode API
- no system-state API (battery, volume, brightness, radios, Focus)
- no native window handle and no overlay-panel or layer-shell support
- headless testing that cannot draw pixels, fake a second launch or fake a socket
- a set of API-ergonomics traps

These spot-checks were run against the local nsh-core 0.7.1 source:

- `lib.rs:105 pub mod websocket` and `runtime/mod.rs:39 mod websocket` (private).
- `background()` calls `tokio::spawn` directly (`element/ambient.rs:1771-1776`).
- `app_info()` exists (`ambient.rs:739`), and so does `network()` (`ambient.rs:500`).
- There are two `pub struct Tray` definitions (`desktop.rs:1273`, `element/desktop.rs:1705`).

**Dropped findings.** Some findings were dropped as wrong, already fixed or not actionable:

- "NSH has no tray or global hotkey": `Tray` exists, and the starter uses `set_tray` and `register_global_shortcut`.
- "Linux click-through not implemented": a later finding shows `nsh-platform-linux` uses an empty input region.
- "nsh-microphone has no MicSource": the starter has since wired it.
- Unverified "check whether X exists" items, where a later finding settled the answer.
- Environment notes: kache wrapper, parallel cargo contention, shell glob pitfalls, mutation-test hygiene.
- Notes about the agents' own process.

---

## Cross-cutting actions (do these first)

### High

1. **Release every library on NSH 0.7.x so the starter can delete `vendor/`.** Add a new `## [X.Y.Z]` heading to CHANGELOG.md on master once CI is green. The `changelog-release.yml` workflow then bumps, tags and publishes. Do not bump versions by hand. Use **0.2.0**, because moving from nsh-core 0.6 to 0.7 is breaking under 0.x semver.
   - Affected crates, all at crates.io 0.1.0 with nsh-core ^0.6 and 0.7.1 on master: query, form, secure-storage, microphone, auth, background, biometrics, camera, connectivity, deep-links, device-info, http, logging, ocr, pdf-export, permissions, purchases, qr-code, share, text-to-speech, in-app-review, firebase (all 13 crates).
   - The index check confirmed `nsh-query 0.1.0 ['^0.6.0']` and `nsh-form 0.1.0 ['^0.6.0']`.
   - widgets is the same case: 0.4.1 requires ^0.6, so release 0.5.0.
   - Not affected:
     - icons: 0.2.0 already requires ^0.7.0.
     - Not on NSH at all: native-deps 0.2.0, bluetooth 0.1.0 (no nsh-core dependency) and maven (archived).
     - wake-lock has no nsh-core dependency, but needs a 0.1.1 for fixes.
   - Why it matters: until these ship, `cargo add`/`nsh add` gives an NSH 0.7 app a second nsh-core, and the starter has to keep hand-synced vendored copies.
2. **Remove `tsx/` symlinks that point outside the crate.** Each crate's `nsh.json` exports resolve only through a git mode-120000 link to `../../packages/<name>/src`. `cargo package` dereferences it, so the published tarball is fine. Vendored copies, Windows checkouts and `nsh add --path` break.
   - Confirmed in: background, biometrics, camera, connectivity, deep-links, device-info, in-app-review, logging, microphone, ocr, pdf-export, permissions, purchases, qr-code, secure-storage, share, text-to-speech.
   - secure-storage also has `android/classes.dex -> ../../../native/android/classes.dex`, which `include_bytes!` reads at compile time (`src/android/jni.rs:37`).
   - Fix: keep the TS source as real files inside the crate, or copy it in during `publish-crates.sh`. Add a CI check that fails on any symlink in `cargo package --list` or in the crate directory.
3. **Gate releases on green CI.** In every repo, `changelog-release.yml` publishes on any CHANGELOG push with no dependency on `ci.yml`. AGENTS.md says "CI must be green first", but nothing enforces it, and crates.io versions are immutable. At least two masters are red today: camera and permissions both fail the `grep -i warn` step on NSH's "WebKitGTK 6.0 is not installed" host message.
4. **Add a pre-publish check that the crate's nsh-core requirement matches the NSH version CI installs.** This is the gap that let every 0.1.0 ship on ^0.6.

### Medium

5. **Fix the shared CI template in every repo:**
   - `grep -i warn build.log` matches NSH's own host warning. Filter that line, or install `libwebkitgtk-6.0-dev`.
   - `curl https://nsh.dev/install.sh | sh` has no checksum, and nothing confirms `NSH_VERSION` was honoured. Add `nsh --version | grep 0.7.1`.
   - Add `rust-version = "1.97"`. nsh-core 0.7.x declares 1.97, and the siblings declare none.
   - `release.sh bump` misses `packages/*/nsh.json` versions and refers to a nonexistent `docs/getting-started.md`.
   - Crates set `readme = "../../README.md"`, whose relative links break on crates.io.
   - Add an explicit `include` list.
6. **Refresh status claims to match current CI.** The READMEs, `parity.md` and `site/index.html` across siblings cite CI runs from the NSH 0.6.0 era and say "verified". background and in-app-review status pages still say "scaffold, no implementation".
7. **Standardise the sibling checkout name.** The org layout is `~/nsh/<name>` with no `nsh-` prefix, but CI clones `../nsh-query` and `../nsh-form`. `starter/tests/remote_screen.rs` tries both names. firebase has an uncommitted `demo-rs` path change, and auth has an uncommitted `host-desktop` path change, both for this reason. Pick one name, document it in each README, and make tests skip with a clear message when the sibling is missing.
8. **Make TS packages resolvable by `nsh check`.** The starter's `packages/remote-screen` gets `TS2307 Cannot find module 'nsh-query' / 'nsh-form'`. Siblings need resolvable `types`/`exports` and a documented way for consumers to install them (no npm publishing exists).
9. **Untrack tooling artifacts** (`.zcode/`, `.agents/`, `docs/PROMPT.md`) that contain `/Users/hmziq/...` paths. Found in auth, http, deep-links, bluetooth, background and in-app-review.

---

## query (`~/nsh/query`, nsh-query)

### High
- **Release 0.2.0 on NSH 0.7.** Master's `crates/nsh-query/Cargo.toml` has nsh-core 0.7.1, while the index has 0.1.0 with ^0.6.0. The starter's data screens, query lab and remote_screen depend on it through `path = "vendor/nsh-query"`.
- **Ship resolvable TS types** so `packages/remote-screen` passes `nsh check`. Today it fails with TS2307, then implicit-any errors in `Dashboard.tsx` and `RegisterForm.tsx`. `nsh build` passes, so only `check` catches it.
- **Fix the README install text** (`cargo add nsh-query`, `nsh-query = "0.1"`). It currently installs the NSH 0.6 build.

### Medium
- **Read online status from `nsh_core::network().online()`** (`ambient.rs:500`) instead of defaulting to `true` (`managers.rs:34-35`). The starter's offline banner needs this.
- **Fix `refetch_interval_fn`.** Once it returns `None`, polling stops for good, so the starter remounts the observer to toggle polling. Add a test for toggling.
- **Check `drop(set_interval(...))` / `drop(spawn(...))` in `query.rs:911-931`.** If the handle cancels on drop, interval refetch never fires. Add a test that refetches over time.
- **Add CI runs with `--features persist` and `--features http-cache`.** Neither feature is compiled in CI today.
- **Make `release.sh bump` cover `packages/nsh-query/nsh.json` and `examples/demo/nsh.json`.** CI also hardcodes `--app-version 0.1.0`.

### Low
- **Document `use_diagnostics`**, and add observer counts to `QueryDiagnostic` for the cache inspector.
- **Document the mutation API** (only `mutate_async` returns the result) and the `RetryPolicy` caps: 30 s default, 1 h ceiling.
- **Add an `nsh` peer dependency** to `package.json`.
- **Clean up stale docs.** `parity-typescript.md` still says "nsh 0.6.0". README links break on crates.io.
- The starter's vendored copy differs from master only in the doc comment on `managers.rs:34-35`. Its `docs/STATUS.md` "diff -r clean" claim is stale.

## form (`~/nsh/form`, nsh-form)

### High
- **Release 0.2.0 on NSH 0.7.** master is at `31e2574 build!: migrate to NSH 0.7`, while the index has 0.1.0 with ^0.6.0. The starter vendors it as `vendor/nsh-form`. Its src is byte-identical to master, but it was vendored from pin `7b26c60`, not HEAD.
- **Ship resolvable TS types.** The starter's `RegisterForm.tsx:2` and `ui.tsx:5` get TS2307.
- **Fix the README** `cargo add` / `nsh-form = "0.1"` text.

### Medium
- **Add `Field::on_dynamic` / `on_dynamic_async`.** Only `FieldValidators` has them (`field.rs:159,216`). The starter wrote a `SubmitRule` shim in `ui/form.rs` for "quiet until first submit". Document `ValidationLogic::revalidate()` with an example.
- **Compile `phone` and `persist` in CI.** `form.rs:280`, `rules.rs:196` and `tests/gpui_form.rs:11,143` are never built.
- **Report persist failures.** `Form::persist` swallows storage and serde errors. Return a `Result` or emit a diagnostic. The starter hand-rolls draft saving in `showcase/forms/settings.rs`, partly because of this.
- **Bump `packages/nsh-form/nsh.json` and `examples/demo/nsh.json` versions in releases.**

### Low
- **Add non-panicking variants.** `rules::pattern` uses `Regex::new(..).expect`, and `Field::path()` panics after its array row is removed.
- **Pick one demo app id.** `dev.supernsh.form.demo` and `dev.freeoxide.nshform.demo` are both in use. Decide before the first signed package.
- **Update the parity doc**, which says a TS test "has not been run on 0.7.1" although CI runs it.

## secure-storage (`~/nsh/secure-storage`)

### High
- **Release 0.2.0 on NSH 0.7.** The index has 0.1.0 with ^0.6.0. Commits `86fe0b6` and `6f12f42` are on master with no tag after v0.1.0. `services::secrets` in the starter depends on it.
- **Remove both out-of-crate symlinks** (`tsx/`, `android/classes.dex`). The starter's vendor copy has a dangling `classes.dex`, so it would fail to build on Android.
- **Compile the Swift and Kotlin host samples against 0.7.1 in CI**, or stop claiming 0.7.1 support. The README says they were only "checked by reading".

### Medium
- **Remove the per-handle `Box::leak` in `with_backend`** (`store.rs:24-32`). Use an Arc-backed handle. The starter wraps it in a thread-local `OnceCell` to avoid a leak on each call.
- **Ship a test-safe backend switch** (a process-wide memory override or a feature flag). The starter wrote `use_backend_for_process` with a first-call-wins `OnceLock`, and needs one test binary per backend.
- **Make the crate self-contained.** It uses workspace inheritance and `readme = "../../README.md"`, so vendoring meant rewriting metadata by hand. Add a "package from a clean copy" CI step.
- **Document how `classes.dex` is rebuilt**, and keep the CI reproducibility check.
- **Run `tests/windows.rs` against the real Credential Manager**, not only the mock. Android Keystore and BiometricPrompt have never run on a device. Mark both as preview in the README table.
- **Add a JSON round-trip test** for `native.rs` (`NativeSecureStorage`) in both Rust and TS.

### Low
- **Fix the doc contradiction.** The `backend.rs:13` doc says the type is "Not Send", but the trait requires `Send + Sync`.
- **Add a doc test** confirming `MemoryBackend::new()` is public.
- **Add a scheduled build against the latest nsh-core 0.7.x.**

## microphone (`~/nsh/microphone`)

### High
- **Release 0.2.0 on NSH 0.7** (commit `111bc7c`; the index has 0.1.0 with ^0.6.0). Add a CHANGELOG entry covering `onStateChanged`, `onAmplitudeChanged`, `onChunk` and the 0.6 and 0.7 migrations. The README claim "cargo add pulls in nsh-core 0.7" is false until then.
- **Merge PR #1 (iOS 27 `installTapOnBus` runtime detection)**, which is awaiting maintainer CI approval. Without it, the call in `apple.rs:312` aborts on iOS 27. The starter ships iOS config with this crate.
- **Change the default encoder.** `RecordConfig::default()` uses `AacLc`, but every backend supports only `Wav`/`Pcm16bits`, so the default `start()` fails everywhere (`options.rs:92`; `recorder.ts:22`).
- **Let the crate declare its own platform permissions** through `[package.metadata.nsh]`: `NSMicrophoneUsageDescription`, macOS `com.apple.security.device.audio-input` and Android `RECORD_AUDIO`. Document `capabilities.audio` and the Android 14 `foregroundServiceType=microphone` in the README. The starter hand-wrote all of these into `nsh.json`.
- **Add a per-Recorder fake injection point and a `FakeBackend` reset**, and make `cancel()` affect only the caller's own recording. The starter's process-wide override made `tests/audio.rs:210` flaky (1 run in 15).

### Medium
- **Stop exporting the native module from the TS root entry.** `rustBackend` is re-exported from `index.ts`, so memory-only apps fail to bundle.
- **Make the memory backend honour the configured path and encoder.** It always answers `recording.m4a`. Add tests for `rustBackend`, `listInputDevices` and chunks.
- **Document `FakeBackend` / `Recorder::with_backend`** for downstream tests, and the pull-style chunk usage the starter's `InputSource` relies on.
- **Make the crate self-contained** (workspace inheritance, readme path).

### Low
- **Add a `RecordConfig` builder.**
- **Use a typed enum for permission state across the bridge**, not a string.
- **Log or return the result of `setActive_error(false)`** instead of dropping it.
- **Clean up docs and metadata:** the stale CI run citation, the site page, the "no demo app" decision text, and the `nshm` keyword.
- **Document how this crate relates to Speech** and to web `WebMedia::Microphone`.

## auth (`~/nsh/auth`)

### High
- **Release 0.2.0** for both `nsh-auth` and `nsh-auth-keyring`. Until then, have the README warn that the crates.io version targets NSH 0.6.
- **Make the reference broker handle `refresh_token` and `revoke`.** It only handles `authorization_code` (`tools/broker/server.mjs`), so brokered sessions cannot refresh.
- **Add an async session store, or an adapter for one.** The starter's secrets service is async and stores only a token string. Have the starter persist a serialized `Session`.
- **Promote `examples/host-desktop/src/nsh_http_transport.rs`** into the crate behind a feature. `ReqwestHttp` is compiled out on wasm32, so the starter's web target has no transport.

### Medium
- **Fix three flow-checking bugs:**
  - Check that the id token `sub` matches the userinfo `sub`.
  - Refuse to build a user from unverified claims, and make `claims` `pub(crate)`.
  - Reject a confidential provider that has no `broker_url`.
- **Compare the callback path** as well as the origin.
- **Add timeouts to `ReqwestHttp`.**
- **Align Rust and TS** on `expires_in`, `exp` and fragment callbacks, and add a parity fixture test.
- **Handle large tokens in the Windows keyring.** Its 2560-byte field limit rejects real tokens. Split the field, or fail early with a clear message.
- **Correct the README** where it says web storage is secure. It is memory-only.
- **Pin NSH and siblings in CI.** `NSH_VERSION` is unused, and form and query are cloned unpinned.
- **Add a Rust-only `UrlScheme` to `complete()` recipe.** The starter's email and password seam needs a decision: provider buttons, or an adapter. Do not add a password grant.

### Low
- Make `refresh()` reset its status when `config_of` fails.
- Clean up keyring orphans after a torn save.
- Add a `cargo audit` job (rsa RUSTSEC-2023-0071).
- Fix stale 0.6 and 0.4 doc references.
- Fix the `examples/host-desktop/nsh.json` root `App`, which does not exist.

## background (`~/nsh/background`)

### High
- **Refuse a zero period** (`frequencyMs: 0` or periodic `delayMs: 0`). `next_deadline` in `local.rs:142-149` spins forever on one. Validate in Rust and TS, and guard the loop.
- **Apply the documented 15-minute floor in `register()`** on Apple and Android, or correct `parity.md`. Today the floor applies only in `configure()`.
- **Release 0.2.0 on NSH 0.7.** Also fix `site/index.html`, which still says "scaffold, no implementation".

### Medium
- **Replace host-run claims in `parity.md` and `decisions.md`.** They contradict AGENTS.md's CI-only rule and still pin NSH 0.6.0.
- **Run platform tests in CI.** Add `cargo test` on macos-latest for `apple.rs` and on windows-latest for `tests/windows.rs`, and add Linux backend tests.

### Low
- Surface pump errors in TS.
- Reject a non-string `taskId` with a rejection, not a throw.
- Make `stop(FETCH_TASK_ID)` work, or document that it does not.
- Bound the event queue.
- Remove the four duplicated platform wrappers.
- The starter does not use this crate yet.

## biometrics (`~/nsh/biometrics`)

### High
- **Release on NSH 0.7.** The index has 0.1.0 with ^0.6.0.

### Medium
- **Null-check the biometric service on Android API 28.** `BiometricManager` is API 29+, so availability calls fail there, while the README claims 28+.
- **Add `USE_BIOMETRIC` to `examples/demo/nsh.json`.** Ship and document the demo's polkit policy file.
- **Test `rustBackend` and its option mapping.**

### Low
- Fix the TS and native double timeout.
- Stop relying on `USER` in the Linux fingerprint check.
- Bump pins (windows 0.101, zbus_polkit 7).
- Merge the duplicate CI test steps.
- **Starter note:** using this crate would need `USE_BIOMETRIC` and `NSFaceIDUsageDescription` in the starter's `nsh.json`, plus a decision on its overlap with secure-storage's prompts.

## camera (`~/nsh/camera`)

### High
- **Fix red master CI** (the WebKitGTK warning grep).
- **Release on NSH 0.7, or decide not to.** The crate captures nothing on any platform: every backend is a `NullLink`, and nokhwa is not a dependency, despite what `goals.md` and `parity.md` say.

### Medium
- **Document how this crate relates to `nsh-extra`'s camera feature.** The starter should use `nsh-extra` and should not vendor this crate.

### Low
- Throttle the per-read bridge call in `orientation()`.
- Fix the `fps` wording in `goals.md`.
- Consider yanking 0.1.0 after the next release.

## connectivity (`~/nsh/connectivity`)

### High
- **Release 0.0.2 on NSH 0.7.**

### Medium
- **Document the default probe host** (`connectivitycheck.gstatic.com`) and whether `capabilities.network.hosts` gates it. The starter allows only localhost.
- **Refresh the stale CI citation.** It counts 8 jobs; there are now 9.
- **Document that `state()` returns cached data after `stop()`.**
- **Starter note:** it could replace nsh-query's manual offline flag once released.

## deep-links (`~/nsh/deep-links`)

### High
- **Release 0.1.1 or 0.2.0 on NSH 0.7.**

### Medium
- **Update the README** to cite a current CI run (there are now 10 jobs).
- **Untrack `.zcode/`**, which contains personal paths.

### Low
- Add host tests for `core_links` and the cancel path.
- Document which Universal Links and App Links steps are the app's job. The starter currently listens on `next_url_scheme_open` directly.

## device-info (`~/nsh/device-info`)

### High
- **Release on NSH 0.7.** The starter's Device page says "model not exposed on 0.7.1".
- **Run the Android helper tests on the host** (`cfg(any(target_os="android", test))`). Today they never run, yet parity rows say "Done".

### Medium
- **Read `nsh_core::element::app_info()`** (`ambient.rs:739`) for web and Linux instead of returning `NotAvailable`. Also carry the `development` flag.
- **Carry the platform status across the TS bridge**, or correct the docs and the test name.
- **Replace the tautological Apple simulator test**, and fix the module doc's `target_abi = "sim"` claim.
- **Verify which exe Windows app info reads** in dev versus packaged runs.
- **Remove the process-global panic-hook swap in the Android probe.**
- **Starter note:** use `app_info()` for the app version now, and this crate for the device model after release.

### Low
- Keep the input string in the Apple OS version. `"18"` becomes `"18.0"` today.
- Unknown targets report `Ios`.
- Remove dead CI steps.
- Version-bump `packages/*/nsh.json`.

## firebase (`~/nsh/firebase`)

### High
- **Release all 13 crates on NSH 0.7.** 0.1.0 is already published, so `changelog-release` will skip unless a new heading is added. The README `cargo add` currently gives a conflicting nsh-core.

### Medium
- **Resolve the sibling layout.** The committed paths, the uncommitted `demo-rs` diff, `setup-siblings` and the README (`~/fo/...`) all disagree.
- **Narrow "works on every target"**, or fix the build. wasm32 excludes `nsh-firebase-database` in CI.
- **Re-check source comments that still describe 0.6.0 limits.** For example, `host.rs:5` says `host_call` is private, but 0.7.1 has it public.
- **Generate the publish crate list from workspace members.**
- **Starter auth note:** `AuthProvider::resume(token)` has no equivalent, and there is no public token accessor.

### Low
- Use per-crate READMEs.
- Remove the stale NSH 0.4 iOS clone-and-patch CI workaround.
- Replace the hard-coded `--app-version 0.1.0`.
- Gate the native device proofs, or label them manual.

## http (`~/nsh/http`)

### High
- **Release 0.2.0 on NSH 0.7**, and fix the README install text.

### Medium
- **Align Rust and TS retry defaults** (Rust retries GETs twice, TS never retries) and the set of retryable errors (timeout and 408).
- **Record 0.7.1 gate evidence.** `STATUS.md` is still 0.6.0.
- **Fix the hard-coded `/Users/hmziq/fo/...` path** in `monitor-app` capture tests.
- **Untrack `.zcode/` and the vendored third-party skills.**
- **Starter note:** the TS package works today by source link. Document how its ETag helpers and nsh-query's `http-cache` divide the work.

### Low
- Classify errors by code, not by substring.
- Package `LICENSE`.
- Set `rust-version`.
- Remove the stale "module bodies not written yet" comment in `lib.rs`.

## icons (`~/nsh/icons`)

### Medium
- **Add `<clipPath`, `<use` and `<symbol` to `needs_image`**, or prove the svg element renders them. Bodies in about 15 sets use these tags.
- **Starter:** replace the hand-written `lucide!` icons in `src/ui/icons.rs` with `supernsh_icons_lucide::{PANEL_LEFT, CHEVRON_LEFT, SEARCH}`. No vendoring is needed, because 0.2.0 requires ^0.7.0.

### Low
- Add a CHANGELOG entry for the 0.7.1 pin bump.
- Fall back for a zero-height view box.
- Masked icons ignore the text color around them.
- Extend clippy and tests to all set crates.
- Fix the README icon count (133k vs 465k).

## in-app-review (`~/nsh/in-app-review`)

### High
- **Release on NSH 0.7**, and fix the "scaffold" status page.
- **Make `openStoreListing` work with the default backend.** `RustBackend.storeListingUrl` always rejects (`rust.ts:36-40`).
- **Add a deadline to the Android `wait_for` loop.** It has none, so the busy gate can stick for the whole session.
- **Make the URL tests check shipped code.** `tests/store_listing.rs` tests a restated copy of the rules.

### Medium
- **Gate StoreKit to iOS.** It is compiled for macOS too, where the prompt likely does not exist (unverified).
- **Bump the test app's `nsh.json` version in releases.**
- **Gate or document the exported fakes.**
- **Starter note:** using this crate would need `openUrl: true` and a Play Review dependency.

## logging (`~/nsh/logging`)

### High
- **Release 0.2.0 on NSH 0.7.**

### Medium
- **Fix the timeout semantics.** A write reported as `ERR_LOGGING_TIMEOUT` can still land, and it can overlap the next queued write in TS (and similarly in Rust). Report an "outcome unknown" code instead, or time out only before the append starts.
- **Add a sync or blocking facade and an active-file-path getter for the starter.** Its call sites are synchronous, and its diagnostics page shows `app.log`.

### Low
- Refuse `max_age == 0`.
- Stop listing the directory on every write.
- Add a minimal-versions CI job.
- Document the consumer's `nsh.json` entry.

## native-deps / frameworks (`~/nsh/frameworks`)

### High
- **Validate remote file names and POM groupIds, and the paths in `maven.json`.** Today they are joined into write, rename and delete paths with no check (`maven.rs:923-931,1169,1316-1334`), so `../` escapes the target. A copy of this resolver also sits in the archived maven repo.

### Low
- Make `link()` error when `CARGO_MANIFEST_DIR` is unset, as `link_declared()` does.
- Publish a nsh-maven 0.1.1 move notice.
- Document which Android metadata key is authoritative.
- Add a macOS end-to-end CI job.
- Test the `env` shell quoting.
- Fast-forward the stale local `master`.

The crate itself is released correctly (0.2.0) and has no nsh-core dependency.

## maven (`~/nsh/maven`, archived in intent)

### High
- **Decide on the unpushed `moved-notice` branch.** Pushing it publishes 0.1.1. Then actually archive the repo, or disable its release workflows.

### Medium
- **Point users to native-deps** for the path-traversal fix above, rather than patching this repo.
- The starter needs nothing from this repo.

## ocr (`~/nsh/ocr`)

### High
- **Release 0.2.0 on NSH 0.7.**

### Medium
- **Update stale docs** (`goals.md` says NSH 0.5.1; `audit.md` refers to `pages.yml` and `site/`).
- **Label Apple, Android and Windows recognition as untested on device.**
- The starter does not use this crate.

## pdf-export (`~/nsh/pdf-export`)

### High
- **Release on NSH 0.7.**
- **Fix the README Rust example.** `kind: "text"` does not compile; use `PdfSource::text(...)`.

### Medium
- **Document how `nsh-pdf-export/native` is resolved.**
- **Mark printing as unverified in the platform table.**

### Low
- Correct the CI comment that names 0.7.0.
- Fix the `tsconfig` that extends a gitignored file.

## permissions (`~/nsh/permissions`)

### High
- **Fix red master CI** (the WebKitGTK warning grep).
- **Release 0.2.0.**
- **Correct the "green on every job" claim**, which cites an old run.

### Medium
- **Narrow the description.** Only notifications are live. Every other kind returns `ERR_PERMISSIONS_BRIDGE_UNAVAILABLE`.
- **Stop `with_timeouts()` on `Permissions::new()` from mutating the process-wide singleton.**
- **Add tests for the `NativePermissions` async members.**

### Low
- `cancel()` returns `true` twice.
- Avoid eagerly loading the native module from the root entry.
- The starter has no use for this crate until the microphone or Bluetooth bridges work.

## purchases (`~/nsh/purchases`)

### High
- **Release on NSH 0.7**, and fix the README install line.
- **Document that no StoreKit or Billing host exists.** Every device call answers `NOT_AVAILABLE`.

### Low
- Cover `restore` in the concurrency test.
- Document `nsh-purchases/native`.
- Fix the stale 0.6 decisions entry.

## qr-code (`~/nsh/qr-code`)

### High
- **Release 0.1.1 or 0.2.0 on NSH 0.7.**

### Medium
- **Correct the README claim** that Linux and Windows have permission bridges. They always return `Granted`, and `scan()` is unsupported everywhere.
- **Refresh `decisions.md`**, which pins 0.6.0.

## share (`~/nsh/share`)

### High
- **Release 0.2.0.**

### Medium
- **Hold the one-sheet gate on Android until the chooser closes.** Today it resolves immediately, so the gate does not apply.
- **Unit-test the pure Android and web helpers.**
- **Update the README and `decisions.md`** from 0.6.0.

### Low
- Add a public `can_receive()`.
- `Cargo.lock` is both tracked and gitignored.
- Remove personal paths in `.zcode`.

## text-to-speech (`~/nsh/text-to-speech`)

### High
- **Release 0.2.0.** The README claim "pulls in nsh-core 0.7" is false until then.

### Medium
- **Remove or regenerate `docs/audit.md`**, which is stale.
- **State that Linux emits no word progress.**
- **Run the not-available test** instead of compiling it only.
- **Starter note:** the starter uses `nsh-extra` speech and needs nothing from this crate.

### Low
- Fix the `pause()` race that leaves `paused` stuck after the utterance ends.

## wake-lock (`~/nsh/wake-lock`)

### High
- **Release 0.1.1.** It carries the macOS IOKit link fix (`688ddf4`), the iOS main-queue fix and the wasm-bindgen floor change, and CI is green.

### Medium
- **Fix TS `setModuleLock` / `acquireTag`.** If a release throws, later `enable()` calls stop working until `disable()` runs.
- **Make the public `Backend` trait implementable**, or hide it. External code cannot create a `LockId`.
- **Fix future-tense docs** that say tests are not yet in the tree.

## widgets (`~/nsh/widgets`)

### High
- **Release 0.5.0 on NSH 0.7.** Both crates are at 0.4.1 with ^0.6. Update `docs/decisions.md`, which says NSH main is required.

### Medium
- **Fix the `onChange` loop**, which dies silently on an `io` error or a listener throw.
- **Add unit tests** for the `Widgets` TS API and the Rust public functions.

## skia (`~/nsh/skia`)

### Medium
- **Tag v0.1.0 and date the CHANGELOG.** Install today is git-HEAD-only.
- **Drop the iOS, Android and Windows `skia-safe` dependencies**, which no code path uses.
- **Gate build warnings in CI**, and build `examples/gallery` there.
- **Strengthen the parity test.** "Draws without errors" only checks that more than 40 scenes exist.

### Low
- Re-evaluate the 0.157 to 0.158 rust-skia bump.
- There are no symlinks, so vendoring is safe.

## webgpu (`~/nsh/webgpu`)

### Medium
- **Decide how to publish.** `publish = false` was justified by git dependencies that are now crates.io 0.7.1. Tag v0.1.0, or document the git-only channel.

### Low
- Fix the stale `Cargo.toml` comment.
- Reconcile `rust-version` 1.97 with the CHANGELOG's 1.100.
- Add `cargo package` to CI.
- Include docs in the package.

## bluetooth (`~/nsh/bluetooth`)

### Medium
- **Fix the TS package description.** It ships no bridge, so every call returns `Unsupported`.
- **Stop the TS scan when the iterator returns.**
- **Starter note:** the starter must keep IOBluetooth for paired classic devices. This crate is BLE-only.

### Low
- Add a `files` field to `package.json`.
- Add a rustdoc gate.
- Remove the dead `docs/getting-started.md` bump.
- Remove the personal path in `.zcode`.

## gpui-starter (`~/fo/gpui-starter`, reference only)

### Low
- Re-verify the plan citations against the pinned gpui-pre 0.3.9 and gpui-kit 0.7.3.
- Replace `/home/thragg/...` paths with relative ones.
- Settle rodio versus `services::audio` between plans 13 and 19.
- Plans 06 and 16 depend on plan 01's canvas engine, which is not implemented.
- Consider extracting `collab-protocol` (serde-only) as a shared crate.
- The collab relay rejects reconnects where the peer changed.
- `tests/e2e_navigation.rs` hardcodes `10`.

---

## NSH upstream

### High

**Networking**
1. **Expose a public Rust WebSocket client** on native and wasm, behind the same `access().allows_websocket` check and limits.
   - Today `nsh_core::websocket` exports only the `WebSocketTransport`/`WebSocketTask` traits and types, and the client is `pub(super)` in `runtime/websocket/native.rs`.
   - The starter uses tungstenite 0.28 natively and hand-written web-sys bindings on wasm (`=0.2.129` pins), in `multiuser/live/{transport,browser}.rs`.
   - Also ship a loopback or fake transport in nsh-testing.
   - Make the private limits (8 MiB per message, 8 unread, 30 s timeout) public constants, and document the `network.hosts` rule for `ws:`/`wss:`.

**Images**
2. **Add image decode and encode** for PNG, JPEG and WebP, with EXIF orientation and a pixel limit, returning RGBA. Make `ImageData::from_rgba` public; it is `pub(crate)` today. The starter carries `image_editor/{inflate,png,jpeg}.rs` plus `zune-jpeg 0.5.15`.

**System state**
3. **Add a system-state API** with per-value capability reasons:
   - battery level and charging
   - output volume and mute
   - display brightness
   - Wi-Fi and Bluetooth power
   - low power mode and thermal state
   - Focus/DND
   - UTC offset

   The starter has hand-written `src/native/system/{macos,ios,linux,windows,bluetooth,focus,display}.rs` code using objc2-io-kit, CoreAudio, CoreWLAN, objc2-io-bluetooth, objc2-intents, private DisplayServices via dlopen, and windows-sys. Document which values need private APIs, entitlements or prompts.

**Windows**
4. **Add a public native window handle** (raw-window-handle per platform) and an overlay or non-activating panel primitive. Make notch geometry public: `Display.cutouts` and the notch function are `#[doc(hidden)]` today. Add a window level above `AboveDock` with full-screen-auxiliary behaviour, and a layer-shell decision for Linux. The starter builds the notch floater and command bar in raw AppKit under `src/native/`.
5. **Give `WindowAttributes` a builder or setters.** It is `#[non_exhaustive]` with no constructor, so struct literals fail with E0639.
6. **Fix `background()`.** It panics with "no reactor" when called off a task (`ambient.rs:1776`). Fall back to `executor().runtime()` as `blocking()` does.
7. **Make writing a signal in `cleanup()` safe.** Today it panics with "read or written after its owner was disposed". Make it a no-op with a warning, or document the rule.

**Headless testing**
8. Headless testing needs:
   - pixel or snapshot capture, light and dark
   - `press()` / `drag()` that wait for the selector to appear, and a `start()` that waits for the first frame
   - selectors that reach secondary windows
   - a loud failure (and docs) when a desktop-idiom test uses `Root::of` instead of `windowed_root`
   - `windowed_root` that reads the app's declared capabilities
   - surfaced root panics instead of an "on screen: []" timeout
9. Make `nsh test --target macos` able to run without focus or activation. Tie host processes to the runner and clean them up; an orphan host left the notch on screen for about 170 s.

**Docs**
10. Publish user docs for crate `[package.metadata.nsh]`: infoPlist, entitlements, Android permissions and libraries, and clash rules. Today these are documented only in `nsh-cli/src/module_meta.rs`. Document the capability shapes too: `windows: { overlay: true }`, `audio: true`, `network.hosts`. Name the missing capability in refusal messages.

### Medium

**Platform and runtime**
- **Audio:**
  - Let `AudioPlayer` take bytes or data URIs. Today only URLs and paths work, and a data URI is read as a path on Apple, so the starter commits 2.8 MB of WAVs.
  - Document the `Sound` limits (5 s, 64 sounds, 16 MiB).
  - Add a seek-complete event or seek id. The starter uses `SEEK_SLOP`.
  - Make `AudioFailure::permission` public.
  - Expose an audio-input or PCM tap.
- **Fix `set_clipboard` and `register_global_shortcut` futures.** Both return futures the starter `drop()`s. Make them fire-and-forget internally, or document that they must be awaited. No test confirms the clipboard write lands.
- **Second instance:** add `Headless::second_launch(args)` so `singleInstance` forwarding can be tested.
- **Desktop:**
  - Warn when Linux GTK silently ignores levels and focusability.
  - Investigate the Windows `HWND_TOPMOST` "cause unknown" workaround (`shell.rs:731`).
  - Confirm macOS click-through.
- **Responsive layout:** add a reactive window or viewport size or breakpoint helper. Two `window()` functions in the prelude collide.
- **Gestures:**
  - Give `GestureEvent` a pinch centroid.
  - Normalise the platform split of pinch versus Ctrl+wheel.
  - Expose a tap-versus-drag distinction. `on_press` fires after a drag.
- **Shaders:** allow pausable or scalable shader time, or feeding a custom clock.
- **Defaults:**
  - Decide whether `flex_shrink` should default to 0, unlike CSS. Rows overflow on phones.
  - Give nsh-base parts visible defaults, or warn when they are unstyled.
  - Make the switch's off-track edge visible in the default theme.
- **Tooling:**
  - `nsh check` rewrites `nsh.json` formatting.
  - Screenshot output directories are not auto-created.
  - Headless screenshot errors need a stable code (`ERR_NSH_TEST_UNSUPPORTED`).
  - `nsh test` skips captures silently in headless runs.
  - `nsh doctor` should check for llvm-ar and clang for wasm.
  - Android device selection needs a clear error.
  - The `placeholder app id` warning should not fail `nsh publish` in test harnesses.
  - Restricted macOS entitlements need detection, with per-target and per-build entitlements.
- **Testing:**
  - Expose a public fake audio backend with configurable duration, and non-WAV decode.
  - Add a scroll-into-view helper.
  - Make the `wait_for` timeout configurable.
  - Use one error type across the driver.
  - Fix the ambiguity in `text:` versus `label:` versus `role:` selectors.
  - Let `test_id` on `text()` work as a scope.
  - Offer a custom-drag driver.
  - Add `run_for` fast-forward.
  - Make the headless display list configurable (notch, multiple displays).
  - Capture announcements.
  - Let `hover` and touch be selected per idiom.
  - Make the engine thread stack size configurable; recursion overflowed it.
- **Security:** a Rust app with no capabilities block gets `Capabilities::all()` (`nsh-engine lib.rs:1331`). Deny by default, or document it.

**API ergonomics** (each one cost a compile cycle in the starter)
- Accessibility naming is inconsistent: `accessibility_label`, `label` and `accessible` differ across `View`, `Input` and `Button`, and `Input` has none. `ui` button and slider take a `&'static str` name hard-coded as `"Value"`. `AccessibilityRole` has no `Dialog`.
- `content_padding` rejects `Edges<Points>`.
- `accessibility_live_region` needs a closure, and `LiveRegion` is not in the prelude.
- Closures returning `&str` are not `IntoReactive<SharedString>`.
- `Signal::update` returns nothing and requires `T: Clone`. `SignalEquals` has only `Never`. There is no reactive cell for non-Clone values.
- `stroke_rect` takes `Bounds` only.
- Missing from the prelude: `access`, `component`, `button`. `test_id` takes `&str`.
- `into_any` versus `into_element`.
- `tab_bar` callbacks must be `Copy`.
- `Length` arms mix `Points` and `DefiniteLength`.
- Plot: `BandScale` and friends are `#[non_exhaustive]` without constructors. There is no `Curve::Monotone`. Pie and arc support is unclear.
- `sheet_of` is fixed at 320 wide and full height. There are no sheet detents in the API.
- `t!` in the prelude shadows `rust_i18n::t!`.
- Duplicate `Tray` types (`desktop.rs:1273`, `element/desktop.rs:1705`). Tray takes a menu, not a view.
- `spawn` from long-lived state outlives its owner; the starter uses `Owner::current().run`. `set_interval` handle lifetime is undocumented.

**Documentation**
- Publish complete rustdoc and API indexes for nsh-core, nsh-base and nsh-testing. Agents grepped `~/.cargo/registry` for most APIs.
- Update the nsh skill from 0.5.0 to 0.7.x, with 0.6 and 0.7 migration notes. Split the 46 KB `rust.md`. Version the element site.
- Add guides for: the multi-theme picker and persistence pattern; window and popout APIs; `pb_keyboard`; `announce_for_accessibility`; `catch_error` on web; `ListAlignment::Bottom` + `inverted`; nested text spans; the `stored()`/`dynamic()` footguns; `nsh_core::time` versus std time on wasm (std `Instant` and `process::id()` panic on wasm32); embedding a verified package in a page tree (no element exists).

### Low
- A first-party styled component kit. Each app rebuilds `src/ui` (about 40 files).
- Drag-reorder, spinner, skeleton and breadcrumb primitives.
- Even-odd or hole clip paths.
- A pixelated image-rendering option.
- A 3D mesh or depth path, or an offscreen wgpu bridge.
- A save-dialog capability query.
- A markdown embedding path.
- A built-in FFT.
- Re-export objc2 and block2 consistently on macOS and iOS.
- Fix stale doc comments: `WindowFrame` docs that mention GPUI, `Curve::Natural` naming gpui-base, the `If::new` deprecation, and the `ErrorBoundary` name.
- The Linux dev host builds silently without web views (WebKitGTK missing).
- Confirm `nsh-platform-windows` is published.
- `nsh build` for a Rust app should explain "no bundle".
- Report the objc2-io-bluetooth `powerState` signedness bug upstream.
