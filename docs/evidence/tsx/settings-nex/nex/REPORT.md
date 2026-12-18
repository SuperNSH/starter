# settings-nex, dry report (UNVERIFIED: no nsh test, check or build run, per battery rules)

## Files
- src/pages/settings/appearance.tsx: deleted; replaced by the folder below.
- src/pages/settings/appearance/index.tsx: AppearanceCard (keeps settings-appearance toggle, settings-palette, settings-interface-style wrappers).
- src/pages/settings/appearance/rows.tsx: scheme, style, tint, pane, sidebar, animation rows.
- src/pages/settings/appearance/pickers.tsx: Palette select, light and dark theme selects, Manage themes button.
- src/pages/settings/themes.tsx: ThemesScreen (sections, rows with hover preview, edit, duplicate, delete, import).
- src/pages/settings/theme/view.tsx: ThemeScreen (name, mode badge, preview switch, token groups, contrast warning, revert, cancel, save, delete).
- src/pages/settings/theme/groups.ts: token grouping (Surfaces, Accents, Lines, Charts, Sidebar).
- src/pages/settings/theme/mod.tsx: re-export of ThemeScreen.
- src/pages/settings/mod.tsx: two export lines added (ThemesScreen, ThemeScreen) as the coordinator allowed.
- locales/settings_appearance.en.yml and .zh-CN.yml: 60 keys each, same key set (checked).
- tests/settings_appearance.test.tsx, tests/settings_themes.test.tsx.

## Checks run
- node scripts/rules.mjs: ok (all rules).
- tsc (battery type check): errors only from the not-yet-built store API (TS2339 on store members, TS2305 on types), new translation keys (TS2345/TS2820, untyped until nsh check), and the services/color module (TS2307). Full output: docs/evidence/tsx/settings-nex/nex/tsc-output.txt. No raw colours, no comments, every file under 500 lines (largest 155).
- tsc reported no errors in the two test files, but that tsconfig pass is not proof they were type-checked.

## Tests (all UNVERIFIED, dry)
Run command for each: nsh test tests/settings_appearance.test.tsx  |  nsh test tests/settings_themes.test.tsx (via /Users/hmziq/.local/bin/nsh; run by the gate owner).
Appearance:
- the_color_scheme_is_chosen_saved_and_restored. Planned break: scheme tile writes the wrong value.
- the_tint_pane_and_animation_choices_are_saved. Planned break: setPaneStyle no-op.
- the_sidebar_side_is_chosen_and_saved. Planned break: setSidebarSide not saved.
- a_theme_is_chosen_for_each_mode. Planned break: setThemeFor writes the other mode.
- manage_themes_opens_the_themes_screen. Planned break: push to a wrong route.
Themes:
- the_themes_screen_lists_each_mode_and_marks_the_active_theme. Planned break: active badge always hidden.
- a_built_in_theme_is_chosen_for_its_mode. Planned break: row button does nothing.
- a_hovered_theme_previews_and_the_preview_ends_when_the_mouse_leaves. Planned break: drop onMouseLeave.
- a_new_light_theme_is_named_saved_and_listed. Planned break: save skips saveCustomTheme.
- a_built_in_theme_is_duplicated_and_saved. Planned break: duplicate uses the wrong mode.
- an_imported_theme_is_added_to_the_themes. Planned break: import reports failure.
- a_custom_theme_is_deleted_after_confirming. Planned break: confirm ignored.

## Not covered (planned, not written)
- Contrast warning test (needs the ColorField hex testID and a way to clear a field; app.type appends).
- Name-taken block on save.

## Assumptions to confirm
- See docs/evidence/tsx/settings-nex/REQUESTS.md.
- Test "a_new_light_theme" assumes app.type appends to the default name, so the name contains "Dusk".

## Amendments applied
- Old toggle removed; Appearance Card carries testID settings-appearance; style TileGroup carries settings-interface-style.
- ColorField value is an accessor; imports now match ui's Tile, TileGroup, Art, Swatches and ColorField files.
- contrastRatio is imported from store/appearance.
- rules.mjs: ok. tsc: my files show only keyof-Translations errors (untyped new keys) plus the store's missing previewCustom and contrastRatio exports.

## Verified (powered, nsh 0.10.1), logs in docs/evidence/tsx/settings-nex/powered/
- tests/settings_appearance.test.tsx: ✓ 5 tests: 5 passed, 0 failed (6.0s) (log appearance-run3.log)
- tests/settings_themes.test.tsx: ✓ 7 tests: 7 passed, 0 failed (4.7s) (log themes-run3.log)
- tests/settings.test.tsx: all 11 pass (log settings-run5.log, EXIT 0)
- nsh check: No type errors (check.log). node scripts/rules.mjs: ok.

### Fixes made (root causes)
- Dark text never updated: store dark() was untracked (store fixed it, index.ts:31-33). My card reads appearance.appearance() in the JSX child (src/pages/settings/appearance/index.tsx:13).
- Sidebar test: headless target is a phone, so the desktop-only sidebar row was absent. Harness opens with platform "macos" (tests/settings_appearance.test.tsx, tests/settings_themes.test.tsx).
- Hover test: needed a desktop platform, same fix.
- Import test: the fixture was a Ghostty file without the 16-entry palette; the parser refused it ("The theme file could not be read"). Fixture now carries the palette (tests/settings_themes.test.tsx).
- settings.test.tsx: the accessibility check reads checked (a string, "true") on the radio tile, not selected (tests/settings.test.tsx, interface-style test).

### Breaks applied and verified (each: original restored, diff IDENTICAL, one test run with --filter)
| # | file changed | break | test | log |
|---|---|---|---|---|
| 1 | src/pages/settings/appearance/rows.tsx | dark tile sets light | the_color_scheme_is_chosen_saved_and_restored | break-appearance-01-scheme.log |
| 2 | rows.tsx | compact pane sets comfortable | the_tint_pane_and_animation_choices_are_saved | break-appearance-02-pane.log |
| 3 | rows.tsx | right sidebar sets left | the_sidebar_side_is_chosen_and_saved | break-appearance-03-sidebar.log |
| 4 | appearance/pickers.tsx | mode theme always light | a_theme_is_chosen_for_each_mode | break-appearance-04-mode-theme.log |
| 5 | appearance/pickers.tsx | Manage opens editor | manage_themes_opens_the_themes_screen | break-appearance-05-manage.log |
| 6 | src/pages/settings/themes.tsx | active badge never shown | the_themes_screen_lists_each_mode_and_marks_the_active_theme | break-themes-01-active.log |
| 7 | themes.tsx | row choose does nothing | a_built_in_theme_is_chosen_for_its_mode | break-themes-02-choose.log |
| 8 | themes.tsx | no preview reset on leave | a_hovered_theme_previews_and_the_preview_ends_when_the_mouse_leaves | break-themes-03-hover.log |
| 9 | theme/view.tsx | save returns early | a_new_light_theme_is_named_saved_and_listed | break-themes-04-save.log |
| 10 | themes.tsx | duplicate does nothing | a_built_in_theme_is_duplicated_and_saved | break-themes-05-duplicate.log |
| 11 | themes.tsx | import returns early | an_imported_theme_is_added_to_the_themes | break-themes-06-import.log |
| 12 | themes.tsx | delete when not confirmed | a_custom_theme_is_deleted_after_confirming | break-themes-07-delete.log |
Every break was a single-line change; each test failed; each file was restored (cmp via diff IDENTICAL).
