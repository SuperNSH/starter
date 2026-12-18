# ui: report (battery mode)

Owner: ui. Repo /Users/hmziq/nsh/starter. Status: PARTIAL (battery). Nothing was compiled, linked or run with nsh, cargo or the test runner. Every gate that needs a build is UNVERIFIED (battery).

## Gates (all UNVERIFIED (battery))

- Type check: tsc 7.0.2 (nsh's own TypeScript, nsh-cli-0.10.1/src/check.rs:46), repo-wide, exit 0 after the latest edit. Log: docs/evidence/tsx/ui/tsc-battery.log. This is not nsh check: it does not run the nsh-generated checks or the bundler.
- nsh check, nsh build (no warnings but the known nsh-base toast warning): not run.
- nsh test tests/ui.test.tsx: last run 13/13 (docs/evidence/tsx/ui/test-ui.log). Re-run needed for the latest edits (Dialog testID, Popups TooltipOf open).
- nsh test tests/ui_controls.test.tsx: 17 tests; passed only in a scratch mirror; the repo run was cut off (test-ui_controls.log is a fragment).
- nsh test tests/ui_overlays.test.tsx: 15 tests, new, never run.
- node scripts/rules.mjs (what just rules runs; no cargo): fails only on screen folders outside ui (no tests/<screen>.test.tsx). No ui failure.
- Rust: no changes in this area. Nothing listed as "not compiled (battery)".

## Changes this session

TSX only.
- src/ui/Carousel.tsx, Collapse.tsx (AccordionOfProps), Dock.tsx (DockWorkspaceProps): optional class prop added (tsc errors fixed).
- src/ui/Dialog.tsx: DialogCardProps gains testID, passed to Dialog (needed by the overlay tests).
- src/ui/Popups.tsx: TooltipOf takes open (Accessor<boolean>), forwarded to Tooltip as open (needed by the touch-tooltip test).
- tests/ui_overlays_app.tsx (new harness), tests/ui_overlays.test.tsx (new, 15 tests).
- docs/evidence/tsx/ui/REPORT.md (this file), docs/evidence/tsx/ui/tsc-battery.log.

## Legacy test -> TSX counterpart (every legacy test the ui area owns)

legacy/rust-ui/src/ui (5, unit tests):
- src/ui/tokens.rs every_custom_token_is_declared -> tests/ui.test.tsx every_custom_token_is_declared (same name).
- src/ui/glass.rs the_ground_is_opaque_without_glass_or_without_a_window_material -> tests/ui.test.tsx (same name).
- src/ui/glass.rs the_ground_takes_the_system_material_of_each_desktop -> tests/ui.test.tsx (same name).
- src/ui/glass.rs overlays_frost_where_something_blurs_behind_them -> tests/ui.test.tsx (same name).
- src/ui/glass.rs the_window_material_follows_the_style_and_windows_only_moves_its_backdrop -> tests/ui.test.tsx (same name).

legacy/rust-ui/tests/glass.rs (8; their TSX counterparts are the shell owner's tests/shell_glass.test.tsx, same names, not checked by me):
- classic_keeps_the_window_opaque -> shell_glass.test.tsx (same name).
- macos_opens_transparent_and_from_26_takes_liquid_glass -> shell_glass.test.tsx (same name).
- macos_before_26_blurs_what_is_behind_the_window -> shell_glass.test.tsx (same name).
- windows_glass_is_acrylic_under_a_wash_that_follows_the_setting -> shell_glass.test.tsx (same name).
- glass_frosts_the_palette_in_app_on_android_and_web -> shell_glass.test.tsx (same name).
- glass_frosts_the_dialog_card_on_macos -> tests/ui_overlays.test.tsx glass_frosts_the_dialog_card_on_macos. PORTED, half only: the glass case at macOS 26 and 15; the classic (glass off) half is not ported.
- the_stored_style_beats_the_system_default -> shell_glass.test.tsx (same name).
- high_contrast_forces_classic_and_linux_offers_no_glass -> shell_glass.test.tsx (same name).

legacy/rust-ui/tests/overlays.rs (17; the screen itself is the showcase overlays screen, whose own tests/overlays.test.tsx belongs to its owner; the ui counterparts test the ui components):
1. the_dialog_closes_on_escape_and_returns_focus -> ui_overlays (same name). PARTIAL: closes on Escape; focus return is not asserted (nsh test API has no focus query).
2. the_dialog_keeps_escape_out_when_the_prop_says_so -> ui_overlays (same name). The switch is the app's onCancel, not a DialogCard prop.
3. the_dialog_closes_on_a_scrim_press -> ui_overlays (same name). Presses the dialog view at (8,8): DialogCard has no labelled scrim.
4. the_alert_dialog_deletes_the_draft_from_the_flow -> ui_overlays (same name). Uses confirmDestructive; the showcase's "disabled after delete" check is not asserted.
5. the_action_sheet_reports_the_cancel_answer -> ui_overlays (same name). Covers the AlertDialog cancel path (no action sheet exists in ui).
6. the_sheet_opens_as_a_side_panel_on_desktop_width -> ui_overlays (same name). Checks the text only, not the 320 pt width.
7. the_sheet_opens_as_a_bottom_sheet_on_phone_width -> ui_overlays (same name). Opens the bottom sheet only; no detents.
8. an_invite_adds_the_address_once -> NOT PORTED: showcase logic (the invite list), owner: showcase overlays.
9. the_popover_closes_on_a_press_outside -> ui_overlays (same name).
10. the_menu_selects_items_and_toggles_the_checkable_one -> ui_overlays (same name).
11. the_context_menu_opens_on_a_right_click -> ui_overlays (same name).
12. the_menu_opens_as_a_sheet_on_a_phone -> ui_overlays (same name). Opens and chooses on ios; the sheet presentation itself is not asserted.
13. the_hover_card_opens_on_a_hover -> ui_overlays (same name). The Follow button step is omitted.
14. the_tooltip_opens_from_the_app_on_touch -> ui_overlays (same name).
15. toasts_queue_in_order_and_dismiss_on_the_clock -> ui_overlays (same name). Checks the first two toasts; the Retry/sync steps are omitted.
16. the_dock_drag_lands_in_the_layout_data -> NOT PORTED: needs tab test ids and layout text from the showcase; owner: showcase overlays.
17. the_resizable_panel_steps_from_the_keyboard_path -> NOT PORTED: the Wider/Narrower buttons belong to the showcase; owner: showcase overlays.

Not legacy-named: tests/ui_controls.test.tsx (17) has no legacy test of the same name. Each one covers one control's behaviour as the legacy showcase uses it. tests/ui.test.tsx also has 8 engine tests with no legacy name (the_shell_root_paints..., on_macos_26..., the toast, button, dialog, sheet and dropdown tests).

## Planned breaks (not run; each: one edit, run the test, save docs/evidence/tsx/ui/break-<n>.log, restore from a copy)

Overlay tests (ui_overlays.test.tsx):
1. the_dialog_closes_on_escape_and_returns_focus: Dialog.tsx DialogCard onCancel={props.onCancel} -> onCancel={() => {}}.
2. the_dialog_keeps_escape_out_when_the_prop_says_so: harness App onCancel "if (escapeCloses())" -> "if (true)".
3. the_dialog_closes_on_a_scrim_press: same break as 1.
4. the_alert_dialog_deletes_the_draft_from_the_flow: Dialog.tsx confirmDestructive onAnswer(result.action === "confirm") -> onAnswer(false).
5. the_action_sheet_reports_the_cancel_answer: same file, onAnswer(...) -> onAnswer(true).
6. the_sheet_opens_as_a_side_panel_on_desktop_width: Sheet.tsx open={props.open()} -> open={false}.
7. the_sheet_opens_as_a_bottom_sheet_on_phone_width: same as 6.
8. the_popover_closes_on_a_press_outside: Popups.tsx PopoverOf onOpenChange={(e) => props.onOpenChange(e.open)} removed.
9. the_menu_selects_items_and_toggles_the_checkable_one: Popups.tsx MenuEntry onSelect={props.onSelect} -> onSelect={undefined}.
10. the_context_menu_opens_on_a_right_click: Popups.tsx ContextMenuOf trigger={props.trigger} -> trigger={<View />}.
11. the_menu_opens_as_a_sheet_on_a_phone: same as 9.
12. the_hover_card_opens_on_a_hover: Popups.tsx HoverCardOf {props.children} -> null.
13. the_tooltip_opens_from_the_app_on_touch: Popups.tsx TooltipOf open={props.open?.()} -> open={undefined}.
14. toasts_queue_in_order_and_dismiss_on_the_clock: Toast.tsx TIMEOUT = 5000 -> 50000.
15. glass_frosts_the_dialog_card_on_macos: Glass.tsx DIALOG = 0.72 -> 0.6.

Earlier breaks for ui.test.tsx and ui_controls.test.tsx (30) are in the HANDOFF list of the earlier session; the mapping is unchanged.

## Still to do on power

1. nsh check; nsh build; nsh test one path per run: tests/ui.test.tsx, tests/ui_controls.test.tsx, tests/ui_overlays.test.tsx. Save each output here.
2. The breaks above, one log each (31 in all).
3. Port the 3 unported overlay tests in the showcase overlays screen's own test (their owner), or ask the ui area to add the labelled scrim / dock tab ids if needed.

## Known limits

- nsh test has no focus query: focus return is not asserted.
- Native alert and sheet presentation are not asserted, only the content.
- viewStyle() exposes no glass effect, tint or backdrop filter: the glass test checks the fill alpha only.


## Screen requests (this round, battery)

- Desktop.setAppMenu: already typed for submenus (nsh/desktop MenuItem, desktop.d.ts:161-242); menuGroup added. Test: menu_groups_keep_their_submenus.
- Body and Text: numberOfLines maps to the TextStyle line clamp (types.d.ts:490). Test: body_and_text_clamp_their_lines.
- Button: accessor children accepted and styled as text. Test: a_button_takes_an_accessor_label_and_keeps_its_label_style.
- StyledDatePicker sheet testID: NOT POSSIBLE on nsh/base 0.10.1 types (no popup test id on DatePickerProps). testID reaches the trigger only. Forms needs an nsh/base change or another way to measure the sheet.
- Focus return: src/ui/Focus.ts returnFocusOnClose; ViewRef.focus exists (types.d.ts:1768). Test: a_sheet_closing_returns_the_focus_to_the_rows (checks onFocusIn; an assumption: focus() fires it).
- Focus trap: NOT in nsh/base (no match). Not wrapped.
- Rating control: NOT in nsh/base (no match). Not wrapped; the gallery builds it from ChoiceButton.
- tsc: no errors in src/ui or tests/ui* (repo-wide tsc has 64 errors in other areas).

Planned breaks (not run):
1. menu_groups_keep_their_submenus: Desktop.ts menuGroup `submenu: items` -> `onSelect: undefined`.
2. body_and_text_clamp_their_lines: Text.tsx lines() `return count === undefined ? {} : { numberOfLines: count };` -> `return {};`.
3. a_button_takes_an_accessor_label...: Button.tsx remove `|| typeof own.children === "function"` from the text test.
4. a_sheet_closing_returns_the_focus_to_the_rows: Focus.ts `untracked(() => target()?.focus());` -> `untracked(() => target());`.


## Verification run (power back)

Final passing runs (restored code), saved as docs/evidence/tsx/ui/test-<file>.log:
- tests/ui.test.tsx: 13 passed, 0 failed.
- tests/ui_controls.test.tsx: 17 passed, 0 failed.
- tests/ui_overlays.test.tsx: 15 passed, 0 failed.
- tests/ui_requests.test.tsx: 4 passed, 0 failed.
tsc: 0 errors in src/ui and tests/ui*; repo-wide 1 error, in tests/canvas.test.tsx (not ui; sent to screens-canvas in REQUESTS.md). rules: ok.

Planned breaks: 49 run, 49 confirmed (the named test failed, source restored; logs docs/evidence/tsx/ui/break-1.log .. break-49.log):
- 1-10 ui.test; 11-13 ui.test; 14-20 ui_controls; 21-30 ui_controls; 31-45 ui_overlays; 46-49 ui_requests.
- Deviations from the planned list, with reasons:
  - 1: anchor "success" twice; used the CUSTOM_TOKENS entry (Tokens.ts line 73).
  - 3, 7: the tests compare against the imported constants, so changing a constant cannot fail them; the break changes the use in Glass.tsx.
  - 9: the test waited for a gone toast with the default 5 s timeout, so it could not tell dismiss from timeout. Test tightened: after 1 s, Undo must be gone.
  - 11 and 31: escape also closes through onCancel, so the break removes both the closeOnEscape path and onCancel.
  - 15: the test never pressed select-all from empty. Test extended: press select-all, check it is checked, press again, check it is unchecked.
  - 20: the test read the input's own text. Mirror text is now "mirror <value>" and the test checks it.
  - 22: the number test read the input's text. Mirror is now "age <value>" and the test checks it.
  - 33: the scrim press closes natively, so the break removes backdropTestID (the press then has no target).
  - 36/37 and 39/41: the same line breaks both tests; both are named in the logs.
  - 45: break changes the use of DIALOG in Glass.tsx (the constant is compared by the test).
- Code changes made to pass the failing tests: DialogCard forwards closeOnEscape and backdropTestID (Dialog.tsx); the dialog popup class drops flex-1, so the backdrop is reachable by a press (Dialog.tsx); the harness, outside-press view, menu checkbox selector, and focusable focus target were fixed in tests/ui_overlays_app.tsx, tests/ui_overlays.test.tsx and tests/ui_requests_app.tsx.
- Not done: the scrim test checks that the dialog closes when the backdrop is pressed; the closing is native, not via onCancel. Visual check of the dialog without flex-1 has not been done (no screenshot).
