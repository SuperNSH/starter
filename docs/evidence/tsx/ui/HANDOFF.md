# ui: handoff (TSX port of legacy/rust-ui/src/ui)

Owner: ui agent (t31v). Repo /Users/hmziq/nsh/starter, nsh 0.10.1 (/Users/hmziq/.local/bin/nsh).

## Done

`src/ui/` — 34 files, one per legacy `ui/*.rs` (33) plus `Style.ts` (`classes`, `SAFE_AREA_CLASS`, `safeAreaPlus`):
Glass.tsx Icons.ts Tokens.ts Style.ts Text.tsx Layout.tsx Button.tsx Nav.tsx TabBar.tsx Toast.tsx Dialog.tsx Sheet.tsx
Popups.tsx Command.tsx Desktop.ts (the shell's set, announced "ui core ready") and Controls.tsx Field.tsx Select.tsx
Pickers.tsx Form.tsx Tabs.tsx Table.tsx Dock.tsx Editor.tsx Color.tsx Resizable.tsx Number.tsx Avatar.tsx Tree.tsx
Pagination.tsx Scrollbar.tsx Link.tsx Carousel.tsx Collapse.tsx. Longest file 281 lines. No `#hex`/`rgb(`/`hsl(` in src/ui.
Strings: 37 `ui.*` keys in `locales/ui.en.yml` + `locales/ui.zh-CN.yml` (both complete; `nsh check` regenerates the key types).

Tests: `tests/ui.test.tsx` (13: the 5 legacy unit tests of glass.rs/tokens.rs with their names, plus 8 engine tests on
`tests/ui_app.tsx`) and `tests/ui_controls.test.tsx` (17 engine tests on `tests/ui_controls_app.tsx`: switch, checkbox,
tri-state, radio group, slider, tabs, toggle, text field, select, number, pagination, tree, carousel, accordion,
collapsible, link, checkable menu entry, badge/nav row). Headless, manual clock, no network.

## Verified (logs in this folder)

- `nsh check` clean on the whole ui with the full 0.10 types: run in a scratch mirror with the repo's theme + locales
  (`/private/tmp/ui-agent-scratch/ts-app`, same `.nsh/types` 0.10.0/0.10.1 content) — "✓ No type errors", bundler source
  checks clean. In the repo `nsh check` was blocked for a while by `ext/starter-native` compile errors (not ui); the
  last repo runs of `nsh test` built 6 crates and the headless runner fine, so the repo type-check is implied, not logged.
- `nsh test tests/ui.test.tsx` in the repo: 13/13 — `test-ui.log`.
- `nsh test tests/ui_controls.test.tsx`: 17/17 in the scratch mirror (output not saved); the repo run was interrupted
  by the battery stop — `test-ui_controls.log` is a 5-line fragment. UNVERIFIED in the repo.

## Not done (in order)

1. Run `nsh check` and `nsh test tests/ui.test.tsx tests/ui_controls.test.tsx` (one path per invocation) in the repo; save
   the outputs here. If a controls test fails in the repo but passed in the mirror, suspect the debug runner's warnings,
   not the code: the only known one is nsh-base's ToastStack (below).
2. The break pass. No test has been seen failing against a deliberate break yet; none of the 30 is proven. Each needs
   `break-<n>.log` (test name, the break as a diff line, the failing output). Suggested breaks, one per test, all in src/ui:
   tokens CUSTOM_TOKENS entry "success"→"succes"; Glass.tsx `!active`→`active`, `TINT_DARK` 0.65→0.6, blur `radius: 28`→20,
   `transparent: glass && os === "macos"`→`transparent: glass`, `WASH_LIGHT` 0.56→0.5, ShellRoot `style={[paint(shellGround), …]}`
   →`style={[rest.style]}`; Toast.tsx `TIMEOUT` 5000→50000, drop `manager.dismiss(entry().id)` in the item's `run`;
   Button.tsx add `disabled={false}` after the spread; Dialog.tsx drop `onCancel` on DialogCard; Sheet.tsx `open={true}`;
   Popups.tsx MenuEntry `onSelect={undefined}`, CheckableMenuEntry `own.onChange(false)`; Controls.tsx SwitchRow `!e.checked`,
   CheckboxTriState `? 0 : 0`, RadioGroupControl `checked={false}`, SliderControl `own.value.set(own.min)`;
   Tabs.tsx TabBar `selected={false}`, ToggleControl `pressed={false}`; Field.tsx `own.onChange("")`; Select.tsx
   `own.onChange(null)`; Number.tsx `own.onChange(null)`; Pagination.tsx `props.page.set(1)`; Tree.tsx `own.selected.set("")`;
   Carousel.tsx `own.page.set(0)`; Collapse.tsx `own.value.set(["q1"])`, CollapsibleSection `open={false}`;
   Link.tsx `href={null}`; Layout.tsx Badge `BADGE_TONES["neutral"]`.
3. `docs/evidence/tsx/ui/REPORT.md` (the contract's report) once 1–2 are done.
4. `just rules` (scripts/rules.mjs, scaffold) has not been run against src/ui: check rule 3 (no module-level `signal()` in
   ui — Toast.tsx keeps its queue in a plain array + a Set of listeners on purpose; see traps) and the colour reader.

## Agreed with other areas

- shell (t31x): `<ShellRoot glass={appearance.glassOn} testID="shell-root" class …>` provides the flag; under it
  `useGlass(): Accessor<boolean>`. `windowAttributes(glass, os)` → `{ transparent, backdrop }` for `<Window>`;
  `hasWindowMaterial(glass, os?)`, `liquidGlass()`, `PANE_INSET`, `PANE_RADIUS`; `popoverGround()/sheetGround()/
  toastGround()/dialogGround(): ViewStyle`, `shellGround(): Ground`, `paint(() => Ground)`; `popupSurface()`,
  `popupBackdrop()`, `popupSurfaceProps()`; `<Button variant size name onPress testID>`, `<ChoiceButton>`,
  `<IconButton glyph name>`, `<IconSvgButton svg name size?>`; `SIDEBAR/BACK/SEARCH`, `lucide()`, `svgUri()`;
  `<MobileTabBar items selected onChange?>`, `<ThemedTabBar tabs selected onChange?>`, `tabItem()`; `<ToastHost/>`,
  `notify`, `notifyWithAction`; `themedHeaderProps()` spread on `<NavPage>`; `<TextField value onChange(text) placeholder
  testID autoCapitalize …InputProps>` (+ Password/Multiline/Numeric/Frame); Tokens readers; Desktop helpers; tab bar room.
  Shell owns `tests/shell_glass.test.tsx`; ui owns `tests/ui*.test.tsx`. All delivered and type-checked.
- t31g: the toast "signal was written in a component body" warning is nsh-base 0.10.0/0.10.1 `src/toast/stack.rs:212-222`
  (recorded in docs/upstream-issues.md). Not ui's.

## Traps found (nsh 0.10 TSX)

- A host element drops `children` that come only through a spread; and a spread that still holds `children` plus an
  explicit `{children}` creates every child component twice (first copy dropped without cleanup). Always
  `split(props, [...own, "children"] as const)` and render `{own.children}`. `as const` matters: without it `rest` types as `{}`.
- `Context.Provider value={x}` reads `value` once (nsh-js dom.rs `provider_run`): never reactive. Glass's context carries
  the accessor; readers call it inside JSX props.
- Reads in a component body are untracked: `token()`/signal reads must sit in JSX prop expressions (verified with
  `setColorScheme`); class tokens (`bg-background`) follow the theme on the next frame.
- Headless `platform.version` is "0.0" on every OS: stub it with `open({ modules: { nsh: { platform: {...} } } })` for
  macOS 26 paths. `clock.runFor(5000)` once does not drive a 50 ms interval through a 5 s timeout: step it (250 ms).
- `viewStyle()` exposes only backgroundColor/opacity/radii/borders/shadow: no glassEffect, tint or backdrop filter.
- A component's `class="…"` after `{...rest}` overrides the caller's class: use `classes(base, rest.class)`.
- `MenuItem`'s indicator stays mounted: show the mark with `indicatorClass="opacity-0 checked:opacity-100"` (legacy's ✓ was
  always visible; a bug, not kept). `Progress.value` is 0–100. `t()` keys must be literals (`as const` tables for the
  weekday/month names). `expect(value)` takes one argument. `nsh test` takes one path per run.
- `split` keys must be `keyof T`: base props such as SelectProps/ComboboxProps/DatePickerProps have no `children`.
