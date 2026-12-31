---
title: Overview & Quick Start
summary: Clone nsh-starter, run it on macOS, iOS, Android, desktop and web, and make it your app.
---

## What is nsh-starter

An application boilerplate and reference for Native Shell. The UI is TSX on NSH 0.12, with `nsh-query` for async data and `nsh-form` for forms. Rust is only in the native modules under `ext/`.

## Quick start

Install nsh 0.12.0 or a later 0.12, `just` and stable Rust. `nsh.json` names `query`, `form`, `secure-storage` and `microphone` by path, so clone them next to the starter.

Each platform needs more tools, such as Xcode for iOS, the Android SDK and NDK for Android, and Visual Studio Build Tools on Windows. You also need extra Rust targets and `nsh component add android ios web`. Follow the [prerequisites](https://github.com/SuperNSH/starter#prerequisites) first.

```bash
git clone https://github.com/SuperNSH/query.git
git clone https://github.com/SuperNSH/form.git
git clone https://github.com/SuperNSH/secure-storage.git
git clone https://github.com/SuperNSH/microphone.git
git clone https://github.com/SuperNSH/starter.git my-app
cd my-app
just check
just run-macos
```

On other platforms, use `just run-linux`, `just run-ios`, `just run-android` or `just run-web`.

## What is in it

- **Shell:** sidebar on wide windows, tabs on phones, command palette, deep links, undo and redo, four interface styles.
- **Data and forms:** an infinite feed with optimistic updates, query devtools, a validated sign-up form.
- **Graphics and media:** shaders, an infinite canvas, a multiuser whiteboard, an image editor, audio and music players, an AI chat.
- **Signed packages:** a TSX package published with `nsh publish`, verified and revocable.
