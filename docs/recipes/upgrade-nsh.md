# Move to a new NSH release

Every NSH crate must come from the same release, and the `nsh` CLI should match it: since 0.9, `nsh upgrade` moves the CLI and `nsh update` moves the modules in `nsh.lock`.

1. Read the release notes for removed or renamed APIs.
2. In `ext/*/Cargo.toml`, change every `nsh-*` version together (dependencies, platform crates, dev-dependencies). Change the version `just nsh-version` accepts in `justfile`.
3. `cargo update` in each `ext/*`, then `just check && just test`. Fix compile errors against the new source in `~/.cargo/registry/src/*/nsh-core-<version>`, never from memory.
4. Compile the targets this Mac cannot run: in each `ext/*`, `cargo clippy --lib --target aarch64-apple-ios-sim -- -D warnings`.
5. `just smoke`, then run the app on each target you ship.
6. Re-check the entries of "Facts that bite" in `docs/PROMPT.md` that the release could have changed, and record what you re-ran in `docs/STATUS.md`.
