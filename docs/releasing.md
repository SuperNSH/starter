# Releasing an update

The app updates itself on macOS, Windows and Linux through NSH's updater (`nsh-updater` 0.9.0). It reads a signed manifest, `latest.json`, from a URL you host, downloads the archive for its platform, checks the archive's SHA-256 and size against the manifest, replaces the installed app and restarts. iOS and Android update through their stores, and the web app updates when the page reloads. On those platforms the Settings card explains this and does not check.

The starter ships with no feed, so Settings → Updates reads "Updates not configured" and nothing is checked.

## 1. Make a signing key, once

```sh
nsh keygen keys/updates
```

This writes `keys/updates.secret` and `keys/updates.pub`. Keep the `.secret` file out of git and off shared machines, for example in your CI's secret store. Anyone who holds it can publish an update that every installed copy will accept.

## 2. Point the app at the feed

Add an `"updater"` block to `nsh.json`, and add the feed's host to `capabilities.network.hosts`, because the app fetches the manifest and archive through its own HTTP seam (`src/services/http.rs`):

```json
"updater": {
  "url": "https://updates.example.com/nsh-starter/latest.json",
  "publicKey": "<contents of keys/updates.pub>"
},
"capabilities": {
  "network": { "hosts": ["127.0.0.1", "localhost", "updates.example.com"] }
}
```

The feed URL must use `https://`; plain `http://` is accepted only for `127.0.0.1` or `localhost`, for local tests. A custom host also needs `publicKey`. `"github": "owner/repo"` can replace `url`, in which case the app reads `releases/latest/download/latest.json` from that repository. `src/services/updater.rs` reads this block when the app is compiled and validates it the same way `nsh package` does. An invalid block shows up as the error of the first check.

## 3. Package each desktop

Raise `"version"` (and `"build"`) in `nsh.json`, then on each platform's machine:

```sh
nsh package --target macos     # on a Mac; --sign "<identity>" for a Developer ID build
nsh package --target windows   # on Windows
nsh package --target linux     # on Linux
```

When `nsh.json` contains `"updater"`, each package does two extra things. It ships the updater configuration inside the app as the asset `nsh-updater.json`, and it writes an update archive named `<name>-<version>-<os>-<arch>.tar.gz` (or `.zip` on Windows) into `.nsh/out`. The app only installs updates when it can find that shipped `nsh-updater.json` next to its own executable, so a development run (`cargo run`, `nsh run`) checks and downloads but stops at "Restart to install" with an explanation.

## 4. Write and sign the manifest

Collect the archives from every platform into `.nsh/out` on one machine, write what changed in a Markdown file, and run:

```sh
just update-manifest keys/updates.secret notes.md
```

The recipe runs `nsh update-manifest --key keys/updates.secret --notes notes.md --out .nsh/release <archives>` and copies the archives into `.nsh/release`. It refuses to sign with a key that doesn't match `updater.publicKey`, because every app would reject that manifest. `nsh update-manifest --help` lists the other options:

- `--base-url` for archives hosted somewhere other than next to the manifest.
- `--previous` to add patches from the last release.
- `--link ios=<url> --link android=<url>` for store pages.
- Tagged `--notes zh-CN=notes.zh.md` for translated notes.

## 5. Host it

Upload everything in `.nsh/release` (`latest.json`, `latest.json.sig`, the archives and any `notes.*.md` files) to the directory the feed URL points at. Upload the archives first and `latest.json` last, so no app downloads a manifest that names an archive that isn't there yet. Serve them with `Range` support so the download's progress advances in 1 MB steps; a server that ignores ranges also works, but the download then arrives in one piece.

## What the app does with it

- **At launch:** `store::update::check_at_launch()` checks if a feed is configured, at most once a day (the last check is stored under `app.update.checked_at`). `src/startup.rs` has to call it once in `install()`.
- **In Settings → Updates:** the card shows each step in turn. It starts at "Check for updates" and then shows one of: up to date, version x.y.z available with its notes, downloading with progress, ready to install with "Restart to install", or an error with "Retry". These steps run in tasks that no screen owns, so leaving Settings doesn't stop a download.
- **Restart to install** replaces the installed app or `.app` bundle with the downloaded one and restarts through NSH (`nsh_core::element::desktop::restart`).

NSH also has its own built-in update prompt, a Sparkle-style window (`nsh_core::runtime::prompt_for_update`, drawn by `nsh-base`). It reads the same shipped configuration through the engine. This starter uses its own Settings card instead for two reasons: the card shows every step inside the app, and its tests can drive it through the `services::updater` seam with `FakeUpdater` without any network access.

## Release builds and CI delivery

The steps above make an update by hand. `.github/workflows/release.yml` does all of them when you push a version tag, and builds every other package too. Two more workflows deliver builds outside releases: `pr-builds.yml` for pull requests and `cache-cleanup.yml`, which keeps the Actions cache free for master.

| Workflow | Runs on | Produces |
| --- | --- | --- |
| `ci.yml` | pushes to master, pull requests | the gates; on master, demo builds as the `latest` release and the web demo on Pages |
| `pr-builds.yml` | pull requests (not docs-only ones) | macOS (arm64), Linux (x86_64), Windows (x86_64) and web packages as run artifacts, kept 14 days |
| `release.yml` | a `v*` tag, or Run workflow with a version | every package, `THIRD_PARTY_NOTICES.md`, `SHA256SUMS` and the signed `latest.json`, as the tag's GitHub Release |
| `cache-cleanup.yml` | a pull request closing, or Run workflow with a number | deletes that pull request's Actions caches |

### Cutting a release

1. Raise `"version"` (and `"build"`) in `nsh.json`. The tag must equal it: `scripts/release-version.sh v1.2.0` is the check the workflow runs first.
2. Add a `## [1.2.0] - <date>` section to `CHANGELOG.md`. `scripts/release-notes.sh 1.2.0` cuts it out; it becomes the release's text and the update's notes in Settings → Updates.
3. Run `just notices` and commit `THIRD_PARTY_NOTICES.md` if it changed. The release regenerates the file anyway, but the copy in the repository is the one people read.
4. Optionally run `just release-local`. It writes this machine's desktop package, the web site, the notices and `SHA256SUMS` to `.nsh/release`, as the workflow would, and uploads nothing.
5. Push the tag from a commit on master whose CI passed: `git tag v1.2.0 && git push origin v1.2.0`.

The `ci-passed` job waits for `ci.yml` on the tagged commit and stops the release if it failed. Actions → Release → Run workflow releases the chosen branch's commit instead, under the version you type, and leaves the release a draft unless you clear "draft". A version with a suffix, like `1.2.0-rc.1`, is published as a prerelease. The updater never offers drafts or prereleases.

### What a release contains

Every file is named `<name>-<version>-<platform>.<ext>`, the scheme `nsh update-manifest` reads, with the platform as the updater names it. `scripts/release-package.sh <target> <dist>` runs `nsh package` and copies its output under these names; `just package-web`, `package-linux`, `package-windows` and `package-macos` call it locally.

| File | Built on | Notes |
| --- | --- | --- |
| `-macos-aarch64.zip`, `-macos-x86_64.zip` | `macos-latest`, `macos-15-intel` | the `.app`; ad hoc signed unless the certificate secrets are set |
| `-macos-<arch>.dmg` | same | `scripts/macos-dmg.sh`: the app and an Applications link; notarized and stapled with the Apple secrets |
| `-macos-<arch>.tar.gz` | same | the update archive, only with `"updater"` in `nsh.json` |
| `-linux-x86_64.tar.gz`, `-linux-aarch64.tar.gz` | `ubuntu-latest`, `ubuntu-24.04-arm` | the directory `nsh package` writes (runner, bundle, `.desktop`, metainfo); also the update archive |
| `-linux-<arch>.AppImage` | same | `--format appimage`, with appimagetool 1.9.0 downloaded in the job |
| `-windows-x86_64.zip`, `-windows-aarch64.zip` | `windows-latest`, `windows-11-arm` | the directory with `<name>.exe`; also the update archive |
| `-windows-<arch>-setup.exe` | same | the per-user Inno Setup installer `nsh package` compiles from the `<name>.iss` it writes, when Inno Setup 6 is installed (the job installs it with Chocolatey if the image lacks it) |
| `-android.apk`, `-android.aab` | `ubuntu-latest` | arm64-v8a and armeabi-v7a; signed with the release keystore, else the debug key |
| `-ios-simulator.zip` | `macos-latest` | the simulator `.app` |
| `-ios.ipa` | same | only with the iOS signing secrets |
| `-web.tar.gz`, `-web.zip` | `ubuntu-latest` | the static site made a PWA (below), with the notices inside |
| `THIRD_PARTY_NOTICES.md`, `SHA256SUMS` | `ubuntu-latest` | `sha256sum -c SHA256SUMS` checks a download |
| `latest.json`, `latest.json.sig`, `notes*.md` | `ubuntu-latest` | the update feed, only with `UPDATE_SIGNING_KEY` and `"updater"` |

The `publish` job creates the release as a draft, uploads every file, and publishes it last, so no app reads a `latest.json` whose archives are not there yet. A re-run uploads over the files of the existing release.

NSH 0.9's `nsh package` can write a `.deb` and an `.rpm` (`--format deb`, `--format rpm`); the release does not build them. A Flatpak needs `flatpak-builder` and the Flathub runtimes: `just package-linux flatpak` writes the manifest, and the bundle where `flatpak-builder` is installed, but the release does not build it. `just package-windows msix` makes a Microsoft Store package; the release does not.

### Secrets

All are optional. Without one, its step writes a notice to the run's summary and the release goes on without that file or signature.

| Secret | Used for |
| --- | --- |
| `UPDATE_SIGNING_KEY` | the contents of `keys/updates.secret` (`nsh keygen`): signs `latest.json`. Needs the `"updater"` block in `nsh.json` with the matching `publicKey` |
| `MACOS_CERTIFICATE_P12`, `MACOS_CERTIFICATE_PASSWORD` | a Developer ID Application certificate, base64 (`base64 -i cert.p12`), imported into a throwaway keychain |
| `MACOS_SIGN_IDENTITY` | its name, `Developer ID Application: Example Inc (TEAMID)`: `nsh package --sign` signs with the hardened runtime, and the DMG is signed too |
| `APPLE_ID`, `APPLE_APP_PASSWORD`, `APPLE_TEAM_ID` | notarization with `xcrun notarytool` (an app-specific password); the DMG and the app are stapled, and the zip is made again from the stapled app |
| `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEYSTORE_PASSWORD` | the release keystore, base64; Google Play refuses the debug key |
| `IOS_CERTIFICATE_P12`, `IOS_CERTIFICATE_PASSWORD`, `IOS_SIGN_IDENTITY`, `IOS_PROVISIONING_PROFILE_BASE64` | an Apple Distribution certificate and its profile, for the `.ipa` |

The macOS update archive is written while packaging, before notarization, so the app inside it is notarized but not stapled; Gatekeeper finds the ticket online. With `"updater": { "github": "owner/repo" }` the app reads `releases/latest/download/latest.json`, which is this release's asset. With your own `"url"`, upload the release's `latest.json`, its `.sig` and the archives to that directory, as in step 5 above.

### Third-party notices

`just notices` (`scripts/notices.sh`) writes `THIRD_PARTY_NOTICES.md`: every crate in `Cargo.lock` that a shipped target builds, grouped by license text, then the fonts' OFL. It needs cargo-about 0.9.3 (`cargo install cargo-about --version 0.9.3 --locked --features cli`) and Node. `about.toml` lists the accepted licenses and the targets; a crate under any other license fails the run, so read its terms before adding the license there. The app's own crate is left out, whatever it is renamed to, as it is under `LICENSE`. The release attaches the file and puts it in the web site.

### The web build as a PWA

`nsh package --target web` already writes `manifest.webmanifest` with 192 and 512 px icons, names every file but `index.html` and the manifest by a digest of its content, and precompresses its larger files. `node scripts/web-pwa.mjs <site>` (run by `scripts/release-package.sh web`) adds:

- the manifest's `description`, `orientation` and the icons' `purpose`;
- `sw.js`, a service worker that precaches the site (audio and video excepted: they are cached when first played), serves digested files cache-first and the page and manifest network-first, and answers a navigation from the cache when offline. Its cache is named after a hash of `index.html` and the manifest, so a deploy installs a new worker, which drops the old cache;
- `sw-register.js`, loaded from `index.html`; registration needs HTTPS or `localhost`;
- `.gz` and `.br` beside the files it changed and any text or wasm file `nsh package` left uncompressed. Serve them with nginx's `gzip_static` and `brotli_static`, Caddy's `precompressed`, or a CDN that does.

The worker handles only its own origin: a site packaged with `--asset-url` for a CDN still works, but only what the page's origin serves is cached for offline use.

### Pull request builds and caches

`pr-builds.yml` packages each pull request for macOS, Linux, Windows and the web with `scripts/release-package.sh` (ad hoc signed, the run number as build number) and attaches them to the run; each job's summary links them. It reads the compiler caches `ci.yml`'s demo job saves on master and saves none.

`cache-cleanup.yml` runs on `pull_request_target` when a pull request closes, so it can delete a fork's caches too. It checks out only `tools/ci` from the base branch and runs `tools/ci/delete-pr-caches.sh <number>`, which deletes every cache under `refs/pull/<number>/merge`; `DRY_RUN=1` lists them instead.

### Local recipes

| Recipe | Does |
| --- | --- |
| `just release-local` | the desktop package of this machine, the web PWA, the notices and `SHA256SUMS` in `.nsh/release` |
| `just package-macos [identity]` | `.zip` and `.dmg` of the `.app`, signed with `identity` when given |
| `just package-linux [appimage\|flatpak]` | the `.tar.gz`, and the AppImage (appimagetool on `PATH` or in `NSH_APPIMAGETOOL`) or the Flatpak |
| `just package-windows [msix]` | the `.zip` and, with Inno Setup 6, the `-setup.exe` |
| `just package-web` | the web site as a PWA, as `.tar.gz` and `.zip` |
| `just notices` | `THIRD_PARTY_NOTICES.md` |
| `just install-linux-deps` | the apt packages (`scripts/install-linux-deps.sh --package`): GTK 4 and WebKitGTK 6.0 headers, D-Bus, clang and llvm, and the AppImage and metadata tools |

### Known gaps

- Web packaging needs the app to supply getrandom's custom entropy hook: NSH 0.8.0's web build selects that backend but provides the hook only in `nsh-js`, which a Rust-only app does not link. `src/native/entropy.rs` provides it from Web Crypto, and `.cargo/config.toml` selects the same backend for plain cargo wasm builds; getrandom's `wasm_js` feature, which `ahash` turns on, compiles beside it only from 0.4.4, the floor in `Cargo.toml`.
- `Cargo.toml` has no `[profile.release]` on purpose: `nsh package` builds in its own workspace with its own profiles (fat LTO, one codegen unit, stripped; `opt-level = "z"` on the web) and never reads it, so one here would only slow a plain `cargo build --release`.
- The appimagetool, Inno Setup and Chocolatey steps download tools in CI. On a Windows on Arm image without Chocolatey, the release has the arm64 zip but no arm64 installer.
