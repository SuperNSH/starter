# screens-live requests

to scaffold (locales): the multiuser.* strings (about 120 keys) live in locales/errors.en.yml and errors.zh-CN.yml. The multiuser screen reuses them unchanged and adds no keys. The screen's own pair would be locales/multiuser.en.yml and .zh-CN.yml. The move is yours: I did not edit those files.


to platform: the headless engine does not match starter-native views by selector. In tests/native_vs_app.test.tsx, `role:switch[Wi-Fi]`, `id:native-switch-wifi` and `label:Wi-Fi` see only the app-side switch; `app.nativeProps("id:native-switch-wifi")` rejects with "name the view of a native() element", and `app.accessibility()` gives the native switch a label without a role. The layout tree has it as `native#native-switch-wifi`. Evidence: probe-nvs.run2.log, probe-nvs.run4.log, probe-nvs.run5.log.

to platform: the test bundle prints "the app calls host.call or host.post and nsh.json declares no capabilities.host" because tests/multiuser_socket.ts calls host.call("relay") through a test stub. The stub makes the call work, so this is a warning only. Either the harness should not count as an app bundle, or it needs a documented test-only host grant.


to native: NativeSwitch (ext/starter-native/src/controls.rs:71-80) declares only `on` and `tint`; testID, accessibilityLabel, role and accessibilityState come from ComponentHostProps (.nsh/types/nsh/types.d.ts:188) and do reach the headless tree: the native node reports role "switch", label "Wi-Fi" and testID native-switch-wifi once the app passes role="switch" and accessibilityState={{ checked: on() }} (src/showcase/native_vs_app/rows.tsx). But `role:switch[Wi-Fi]` still counts 1 (expected 2), and `id:native-switch-wifi` / `app.nativeProps` do not match the native node. Need: the headless selector engine (or NativeSwitch's host view) to match a native view by its role and label, so that tests/native_vs_app.test.tsx both_sides_share_one_value can pass. Evidence: test-native_vs_app.test.tsx.run4.log (count still 1), and the accessibility probe output in the same session.
