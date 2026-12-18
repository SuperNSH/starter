# Shell: Nex appearance layout (dry, UNVERIFIED)

Spec: /Users/hmziq/.gemini/antigravity-cli/brain/9c28e48c-8de6-4d3d-8d11-8ca9c58cdbc4/tsx/NEX_SPEC.md (section "Shell"). Battery rules: no nsh test, check, build or cargo in this pass. Every test below is UNVERIFIED (dry) until it is run.

## Files
- src/shell/Pane.ts (new): comfortable(), paneInset() (PANE_INSET when comfortable, else 0), paneRadius(), sidebarOnLeft(), motion(kind) over appearance.motionMs. Reads store/appearance: paneStyle, sidebarSide, motionMs (spec, store part).
- src/shell/Shell.tsx: DesktopShell renders the sidebar on the chosen side (two <If> blocks around the pane); the pane takes paneInset/paneRadius and a comfortable border and background; transitions margin, border-radius and border-color over motion("normal"). PhoneShell's tab overlay transitions opacity and transform over motion("normal"). ShellRoot gets tint={() => appearance.tintWithTheme()} (spec: ui's ShellRoot tint prop).
- src/shell/Sidebar.tsx: the inner hairline moves with the side (borderRightWidth on left, borderLeftWidth on right); the root transitions width over motion("normal"); rows transition colours over motion("fast").
- src/shell/PageScreen.tsx: headerLead() drops the glass argument; it clears the window buttons when the sidebar is open on the left, and otherwise subtracts paneInset(). The Accessor and useGlass imports were removed with it.
- tests/shell_layout.test.tsx (new): 9 tests, listed below.

## nsh APIs used (cited)
- transitionProperty / transitionDuration: .nsh/types/nsh/types.d.ts:382, 384.
- app.layout, app.viewStyle, app.press, app.waitFor, app.waitUntil: .nsh/types/nsh/test.d.ts:629 (layout), 602-606 (waits), ViewStyle at test.d.ts:445 (has cornerRadii, borderWidths, backgroundColor; no transitionDuration, so motion is measured by layout, not style).
- app.clock.runFor(ms): .nsh/types/nsh/test.d.ts:750 (Clock).
- NavStack has no transition-duration prop (.nsh/types/nsh/base.d.ts:7078-7091): page transitions cannot follow motionMs. See REQUESTS.md.

## Tests (all UNVERIFIED, dry)
Run each as: /Users/hmziq/.local/bin/nsh test tests/shell_layout.test.tsx --filter <name>
1. the_comfortable_pane_is_inset_by_default. Planned break: Pane.ts paneInset() returns 0.
2. the_compact_pane_is_edge_to_edge. Planned break: paneInset() returns PANE_INSET always.
3. the_sidebar_is_on_the_left_by_default. Planned break: sidebarOnLeft() returns false.
4. the_sidebar_moves_to_the_right_and_the_pane_follows. Planned break: Shell.tsx first <If> uses !sidebarOnLeft().
5. the_sidebar_on_the_right_keeps_a_compact_pane_edge_to_edge. Planned break: paneInset() returns PANE_INSET always (the compact pane then keeps its inset).
6. the_motion_off_collapses_the_sidebar_at_once. Planned break: Sidebar root transitionDuration literal 300 (motion("normal") replaced).
7. the_natural_motion_collapses_the_sidebar_over_time. Planned break: Pane.ts motion() returns 0 for "normal".
8. the_snappy_motion_is_done_before_the_natural_one. Planned break: Pane.ts motion() returns 10000 for "normal".
9. the_tint_switch_reaches_the_shell_root. Planned break: remove tint={...} from Shell.tsx ShellRoot.

Test 9 needs ui's ShellRoot to render a layer with testID shell-tint only while tint is on (REQUESTS.md). PROBE_MS = 100 in tests 7-8 is set against the store's motionMs values, to check when they land.

## Type check (dry)
tsc -p tsconfig.json --noEmit: the only errors in src/shell/Pane.ts and src/shell/Shell.tsx are the expected ones from the store and ui parts not yet written: paneStyle, sidebarSide, motionMs and tintWithTheme are missing on store/appearance, and ShellRootProps has no tint yet. tests/shell_layout.test.tsx type-checks.
rules: node scripts/rules.mjs ok (run before the tests were rewritten); re-run after the store and ui parts land.

## Not covered
- Page transitions (NavStack): no duration prop; reported to coordinator.
- The header lead with the sidebar on the right: no test (the value depends on the title bar's left inset).

## Page transitions under Off (coordinator follow-up, dry)
- NavStack has no `animated` prop. NavStackProps (.nsh/types/nsh/base.d.ts:7078-7091) lists testID, style, class, children and onChange only. The `animated?: boolean` at base.d.ts:7111 is StatusBar's, and base.d.ts:1763 is a rich editor's scroll option. So `animated={animationStyle() !== "off"}` would not type-check, and it was not added.
- The test API has no way to observe a page transition's animation (test.d.ts has no animated/transition field on layout or stacks), so no test for it is written. Page transitions stay on the platform's default under Off until nsh adds the prop or ui wraps NavStack. Reported in REQUESTS.md.
- Keep the comfortable pane in Classic: unchanged (paneInset does not depend on the interface style).

## Powered run (full headless suite was 24 failing in shell_glass and shell_layout; this round)
Commands: /Users/hmziq/.local/bin/nsh test tests/shell_glass.test.tsx ; /Users/hmziq/.local/bin/nsh test tests/shell_layout.test.tsx ; /Users/hmziq/.local/bin/nsh test tests/shell_layout.test.tsx --filter <name> (breaks). Logs in docs/evidence/tsx/shell/powered/.

### Fixed (test expectations follow real UI changes; no assertion weakened)
- shell_glass: setStyle selector role:button[Classic|Glass] -> role:radio[...] (Interface style is now radio tiles).
- shell_glass: Classic keeps the comfortable pane (inset 8, radius 8, bordered, opaque): classic_keeps_the_window_opaque, windows_glass..., macos_opens... use paneCard; panePlain helper removed (unused). glass_frosts... expects a comfortable pane too.
- shell_glass: high_contrast...: Interface style is no longer removed; the Glass tile is disabled (accessibility disabled === true), so the test checks that.
- Shell: transitionProperty "margin, border-radius, border-color" and "width" were rejected by the engine (warn invalid value); removed. The sidebar collapse now uses LayoutAnimation.configureNext(LayoutAnimation.create(motionMs("normal"))) (Pane.ts animated(), used by RailToggle) - .nsh/types/nsh/index.d.ts:1828, 1915-1927.
- shell_layout natural test: the clock is paused before the rail press so the press cannot finish the collapse.

### Results
- shell_glass.test.tsx: 7 passed, 0 failed (powered/test-shell_glass.test.tsx.log).
- shell_layout.test.tsx: 8 passed, 1 failed (powered/test-shell_layout.test.tsx.log). Failing: the_natural_motion_collapses_the_sidebar_over_time: expected 52 to be greater than 52.
  Root cause (probe, powered/probe-width.log, probe file deleted): with the clock paused, the sidebar width is 232 before the rail press and 52 at the first sample (20 ms later) and after. LayoutAnimation.configureNext does not show a width animation in the headless run, and the test API has no layout-animation observation (test.d.ts). CSS transitionProperty cannot animate width either (the engine rejects it).
  Not fixed: needs either an observable animation in headless or a different measurement. Not weakened.

### Breaks (each restored; diff empty; powered/break-<L#>.log)
- L1 the_comfortable_pane_is_inset_by_default: Pane.ts paneInset returns 0 -> FAILED (expected).
- L2 the_compact_pane_is_edge_to_edge: paneInset returns PANE_INSET -> FAILED (expected).
- L3 the_sidebar_is_on_the_left_by_default: sidebarOnLeft returns false -> FAILED (expected).
- L4 the_sidebar_moves_to_the_right_and_the_pane_follows: Shell.tsx left <If> uses !sidebarOnLeft -> FAILED (expected).
- L5 the_tint_switch_reaches_the_shell_root: Shell.tsx drops tint prop -> FAILED (expected).
- L6 the_motion_off_collapses_the_sidebar_at_once: Pane.ts motion("normal") replaced by 250 -> PASSED. The test does not detect it: in headless the collapse is not animated, so the durations cannot be seen. Weak test; kept, not weakened.
- L7 the_natural_motion_collapses_the_sidebar_over_time: duration 0 -> FAILED (also fails unbroken, see above).
- L8 the_snappy_motion_is_done_before_the_natural_one: duration 0 -> PASSED. Same reason as L6: weak test.

### Not run as breaks
- shell_glass tests were not written dry; no breaks applied to them in this round.

### Gates
- /Users/hmziq/.local/bin/nsh check: "No type errors in ." (powered/nsh-check.log).
- node scripts/rules.mjs: ok (powered/rules.log).
- No raw colour literal in src/shell or my tests; the grep hits are src/ui/Tokens.ts toSrgb( (false positive, ui's file) and src/showcase/tutorial/dashboard.tsx "#1042" (an order number, showcase's file).
- No file in src/shell or my test files is over 500 lines.
