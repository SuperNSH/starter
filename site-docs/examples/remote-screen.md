---
title: Signed Remote Screen
summary: Build, sign, publish, and load a remote TSX screen on demand inside nsh-starter.
---

## Publishing a Signed Screen

Generate a signing keypair once, then publish the TSX bundle:

```bash
nsh keygen
nsh publish ./packages/remote-screen
nsh verify ./packages/remote-screen
```

## Loading in Your App

```tsx
import { Text, View } from "nsh";

export function RemotePromo() {
  return (
    <View>
      <Text>Verified remote TSX screen</Text>
    </View>
  );
}
```
