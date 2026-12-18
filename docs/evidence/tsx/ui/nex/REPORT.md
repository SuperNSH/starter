# Nex appearance: ui part (REPORT)

Status: powered. `tests/ui_appearance.test.tsx`: 10 passed, 0 failed (log: docs/evidence/tsx/ui/powered/test-ui_appearance.test.tsx.log).

## Fixes this round
- `ColorField`: the draft is a `linkedSignal` of the value (nsh .nsh/types/nsh/index.d.ts:648) instead of signal + effect (removes the "signal written in an effect" warning). The swatch falls back to no colour when the value is "" (removes "invalid value for style backgroundColor").
- `ColorField` hex input testID is `<testID>-hex` (coordinator request).
- Test `a_disabled_tile_takes_no_press`: the cause was not the Tile. nsh's `press()` refuses a disabled element with "is disabled", which is the behaviour the test is about. The test now asserts that refusal, and that the text is still "style classic". The disabled flag itself is asserted as before.

## Gates
- `node scripts/rules.mjs`: ok.
- `nsh check`: exit 0, "No type errors in ." (log: docs/evidence/tsx/ui/powered/check.log).
- Raw colour scan of src/: no colour literal from ui. Hits are `toSrgb` (matches `rgb(`) in src/ui/Tokens.ts and order ids "#1042" in src/showcase/tutorial/dashboard.tsx (not colours).
- Largest file in src/ui: 281 lines (Controls.tsx).

## Breaks (each applied to its file, one test run with `--filter`, file restored and checked by diff)
- `the_glass_ground_drops_its_tint_when_tint_is_off`: src/ui/Glass.tsx: light liquid tint forced on (tint flag ignored). Result: failed as planned (✗ tests/ui_appearance.test.tsx › the_glass_ground_drops_its_tint_when_tint_is_off (0ms)). Restored: true. Log: docs/evidence/tsx/ui/powered/break-the_glass_ground_drops_its_tint_when_tint_is_off.log
- `the_tint_layer_is_drawn_only_while_tint_is_on`: src/ui/Glass.tsx: shell-tint If forced true. Result: failed as planned (✗ tests/ui_appearance.test.tsx › the_tint_layer_is_drawn_only_while_tint_is_on (33ms)). Restored: true. Log: docs/evidence/tsx/ui/powered/break-the_tint_layer_is_drawn_only_while_tint_is_on.log
- `a_tile_is_a_radio_that_reports_its_checked_state`: src/ui/Tile.tsx: role radio -> button. Result: failed as planned (✗ tests/ui_appearance.test.tsx › a_tile_is_a_radio_that_reports_its_checked_state (31ms)). Restored: true. Log: docs/evidence/tsx/ui/powered/break-a_tile_is_a_radio_that_reports_its_checked_state.log
- `a_tile_group_is_a_labelled_radio_group`: src/ui/Tile.tsx: role radiogroup -> group. Result: failed as planned (✗ tests/ui_appearance.test.tsx › a_tile_group_is_a_labelled_radio_group (31ms)). Restored: true. Log: docs/evidence/tsx/ui/powered/break-a_tile_group_is_a_labelled_radio_group.log
- `a_disabled_tile_takes_no_press`: src/ui/Tile.tsx: disabled forced false. Result: failed as planned (✗ tests/ui_appearance.test.tsx › a_disabled_tile_takes_no_press (41ms)). Restored: true. Log: docs/evidence/tsx/ui/powered/break-a_disabled_tile_takes_no_press.log
- `the_art_fills_its_tile`: src/ui/Art.tsx: frame height 64 -> 48. Result: failed as planned (✗ tests/ui_appearance.test.tsx › the_art_fills_its_tile (31ms)). Restored: true. Log: docs/evidence/tsx/ui/powered/break-the_art_fills_its_tile.log
- `swatches_draw_one_chip_per_colour`: src/ui/Swatches.tsx: first colour only. Result: failed as planned (✗ tests/ui_appearance.test.tsx › swatches_draw_one_chip_per_colour (40ms)). Restored: true. Log: docs/evidence/tsx/ui/powered/break-swatches_draw_one_chip_per_colour.log
- `a_segmented_control_selects_the_option_its_test_id_names`: src/ui/Segmented.tsx: selected={false}. Result: failed as planned (✗ tests/ui_appearance.test.tsx › a_segmented_control_selects_the_option_its_test_id_names (31ms)). Restored: true. Log: docs/evidence/tsx/ui/powered/break-a_segmented_control_selects_the_option_its_test_id_names.log
- `a_color_field_reports_a_valid_hex`: src/ui/ColorField.tsx: hex regex needs 7 digits. Result: failed as planned (✗ tests/ui_appearance.test.tsx › a_color_field_reports_a_valid_hex (5.0s)). Restored: true. Log: docs/evidence/tsx/ui/powered/break-a_color_field_reports_a_valid_hex.log
- `a_color_field_shows_an_error_and_keeps_its_value_on_invalid_input`: src/ui/ColorField.tsx: invalid text passed to onChange. Result: failed as planned (✗ tests/ui_appearance.test.tsx › a_color_field_shows_an_error_and_keeps_its_value_on_invalid_input (31ms)). Restored: true. Log: docs/evidence/tsx/ui/powered/break-a_color_field_shows_an_error_and_keeps_its_value_on_invalid_input.log

## Nsh APIs used
- `ButtonProps` role / accessibilityState: .nsh/types/nsh/base.d.ts:3036-3038.
- `AccessibilityRole` (radio, radiogroup): .nsh/types/nsh/types.d.ts:771.
- `TabProps`: .nsh/types/nsh/base.d.ts:5521.
- `App.accessibility`, `layout`, `count`, `shows`, `texts`, `press`, `type`: .nsh/types/nsh/test.d.ts (App class).
- `linkedSignal`: .nsh/types/nsh/index.d.ts:648.

## Deviations (unchanged)
- SchemeArt draws the active theme's tokens (inverted dark panel); it does not show the other mode's palette, since ui cannot import store.
- ColorField's value is an accessor.
- Segmented added (TabBar has no per-option testID or disabled).
