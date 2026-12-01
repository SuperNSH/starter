# Releasing an update

The app updates itself on macOS, Windows and Linux through NSH's updater (`nsh-updater` 0.7.1). It reads a signed manifest, `latest.json`, from a URL you host, downloads the archive for its platform, checks the archive's SHA-256 and size against the manifest, replaces the installed app and restarts. iOS and Android update through their stores, and the web app updates when the page reloads. On those platforms the Settings card explains this and does not check.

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
