---
title: Overview & Quick Start
summary: Clone nsh-starter, run it across macOS, iOS, Android, desktop, and web, and customize it for your app.
---

## What is nsh-starter

`nsh-starter` is the production-grade application boilerplate and living showcase for Native Shell. It pairs a Rust-first root crate with a signed TSX remote-screen package (`packages/remote-screen`), with every async screen powered by `nsh-query` and every form powered by `nsh-form`.

## Quick Start

Create a new project from the starter template and launch it on your target platform:

```bash
nsh create my-app --template starter
cd my-app
nsh run --target macos
```

## Included Showcase Modules

- **Shell & navigation**: lifecycle state machine, typed routes, deep links, tray icon, 24 switchable palettes, command palette, and undo/redo.
- **Data & forms**: `nsh-query` infinite lists with optimistic updates, offline banner, cache devtools, and full `nsh-form` validation with autosave.
- **Graphics & media**: WGSL shaders, infinite canvas, multiuser CRDT whiteboard, image editor, audio waveform player, and AI chat stream.
- **Remote screens**: signed TSX bundle publishing (`nsh publish`) and on-demand verification (`nsh verify`).
