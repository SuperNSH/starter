---
title: Signed Remote Screen
summary: Publish, verify and revoke a signed TSX package.
---

## Run the delivery

`packages/remote-screen` is a TSX app of its own. Link its libraries, gate it, then sign it with throwaway keys:

```bash
just test-tsx
packages/remote-screen/scripts/delivery.sh
```

The script runs `nsh keygen`, `nsh certify`, `nsh publish`, `nsh verify` and `nsh revoke`, and writes a delivery record under the package's `.nsh/delivery/`. Keys are never committed.

## In the app

The Remote screen page shows that record: package, signature and revocation. The app does not load the package.
