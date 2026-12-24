---
title: Project Structure
summary: Understand how the Rust root crate, signed TSX package, and target manifests fit together.
---

## Workspace Layout

```text
starter/
├── Cargo.toml                 # Root Rust NSH application crate
├── nsh.toml                   # Platform targets, signing keys, and app metadata
├── src/
│   ├── main.rs                # Entrypoint and shell bootstrap
│   └── showcase/              # Feature modules (forms, data, canvas, shaders, audio)
└── packages/
    └── remote-screen/         # Signed TSX package loaded on demand
```

## Renaming Your App

Update the package name in `Cargo.toml`, bundle identifier in `nsh.toml`, and regenerate native app icons with `icon-generator`.
