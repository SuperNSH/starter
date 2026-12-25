---
title: Project Structure
summary: Where the TSX app, its native modules and the signed package live.
---

## Layout

```text
starter/
├── App.tsx            # the window: launch list and shell
├── nsh.json           # identity, capabilities, locales, dependencies
├── src/
│   ├── app/           # routes, page records, launch list
│   ├── shell/         # sidebar, tabs, header, palette
│   ├── pages/         # the app's screens
│   ├── showcase/      # demo screens
│   ├── store/         # shared state
│   ├── services/      # network, files, system calls
│   └── ui/            # controls
├── ext/               # native modules in Rust
├── locales/           # translations
├── themes/            # theme.json and presets
├── tests/
└── packages/
    └── remote-screen/ # signed TSX package
```

## Rename your app

```bash
just rename acme-app com.acme.app
```
