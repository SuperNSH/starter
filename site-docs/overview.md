---
title: Overview & Quick Start
summary: Clone nsh-starter, run it on macOS, iOS, Android, desktop and web, and make it your app.
---

## What is nsh-starter

An application boilerplate and reference for Native Shell. The UI is TSX on NSH 0.11, with `nsh-query` for async data and `nsh-form` for forms. Rust is only in the native modules under `ext/`.

## Quick start

Install nsh 0.11 and `just`, and check out `query`, `form`, `secure-storage` and `microphone` next to the starter (`nsh.json` names them by path).

```bash
git clone https://github.com/SuperNSH/starter.git my-app
cd my-app
just check
just run-macos
```

## What is in it

- **Shell:** sidebar on wide windows, tabs on phones, command palette, deep links, undo and redo, four interface styles.
- **Data and forms:** an infinite feed with optimistic updates, query devtools, a validated sign-up form.
- **Graphics and media:** shaders, an infinite canvas, a multiuser whiteboard, an image editor, audio and music players, an AI chat.
- **Signed packages:** a TSX package published with `nsh publish`, verified and revocable.
