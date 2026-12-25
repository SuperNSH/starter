# Add a service

A service is anything outside the app's own memory: a backend, a file, a system API that draws nothing. It goes in `src/services/`.

1. **Make `src/services/<name>.ts`.** If a real library will replace it, give it an interface, one local implementation and one function that hands out the instance. `analytics.ts` is the model:

   ```ts
   export interface Analytics {
     track(event: string, properties: unknown): void;
     events(): readonly AnalyticsEvent[];
     clear(): void;
   }

   const shared: Analytics = new MemoryAnalytics();
   let processSink: Analytics | null = null;

   export function useSinkForProcess(sink: Analytics): void {
     processSink = sink;
   }

   export function sink(): Analytics {
     return processSink ?? shared;
   }
   ```

   A test hands in its own instance with the `useXForProcess` function, so it never needs the real thing.

2. **Fail with `AppError`** (`services/error.ts`): `appError("network", "The request could not be made")`. Whoever catches it reports it with `reportError` from `store/errors`.

3. **Read the clock through `services/time`** (`nowMs()`).

4. **Declare what it reaches.** A new host or folder goes under `capabilities` in `nsh.json`. Read the `nsh build` output: a misspelled capability is only a warning.

5. **Import only other services.**

6. **Check**: `just rules && just check && just test`.

## A native module

A view UIKit or AppKit draws, or work too heavy for QuickJS, is Rust in an NSHM under `ext/`: `ext/starter-native` and `ext/starter-media` are the examples. Each exports from one `#[native_module]` function in `src/lib.rs`, and TSX imports it by name: `import { Native } from "starter-native";`. `just check` runs `cargo fmt` and `cargo clippy` over `ext/*`.
