# Nex store part (dry pass, battery rules)

Scope: store API (src/store/appearance), services (color, themeImport), config fields and migration, custom theme storage, store tests and fixtures.
Battery rules: no nsh test, check or build; no cargo. Checks run: tsc (0 errors in src/store, src/services, tests/store, tests/fixtures; 88 repo-wide errors belong to other areas) and node scripts/rules.mjs (ok).

## Files
- src/services/color.ts (new, pure): parseColor, formatColor, mix (Oklab), luminance, contrast, lift.
- src/services/themeImport.ts (new, pure): parseGhostty, parseItermColors, parseOurJson, modeFor, tokensFrom, importFile. Errors are AppError code theme.import.
- src/store/appearance/ split: model.ts (types, constants, oneOf), themes.ts (entries, themeFor, setThemeFor, previewTheme, previewCustom, applyTheme, setSchemeChoice), custom.ts (saved themes in Storage key app.themes.v1, draft, save, delete, import, export), layout.ts (tint, pane, sidebar side), motion.ts (animation, motionMs), presets.ts (unchanged), index.ts (legacy exports kept; restore is now async; contrastRatio re-exported).
- src/store/config/migrate.ts: new fields colorScheme, lightTheme, darkTheme, tintWithTheme, paneStyle, sidebarSide, animationStyle. Schema stays 2; absent keys are derived from theme and palette on read.
- src/store/undo.ts: two new kinds, scheme and themeFor.
- tests/store/appearanceRows.ts, harness.tsx, actions.ts: rows and actions for the new tests.
- tests/fixtures/themes/ghostty.ts, iterm.ts, ours.ts: hand-written fixtures.

## Tests (all UNVERIFIED, dry)
Run command for each: /Users/hmziq/.local/bin/nsh test tests/store/<file>
- appearance_modes.test.ts (6): the_scheme_choice_drives_the_effective_mode; a_preset_with_one_mode_is_listed_under_that_mode_only; setting_a_theme_for_one_mode_leaves_the_other; a_preview_applies_without_saving; tint_pane_sidebar_and_motion_persist; undo_restores_the_previous_scheme.
- custom_themes.test.ts (6): a_new_theme_is_saved_under_a_unique_name; a_custom_theme_can_be_chosen_for_its_mode; deleting_the_chosen_theme_falls_back_to_default; an_imported_terminal_theme_joins_the_list; a_bad_import_is_refused_with_its_error; saved_themes_load_at_launch.
- theme_import.test.ts (7): ghostty_fixture_parses_its_colours; iterm_reals_become_hex_colours; our_json_keeps_name_mode_and_tokens; a_dark_background_imports_as_dark_mode; derived_tokens_cover_every_name_and_read_on_their_fills; a_file_without_a_background_is_refused; lift_reaches_the_contrast_target.

## Planned breaks (each: apply one edit, run its file, confirm the named test fails, save break-<n>.log, restore). None run in this pass.
- B1 the_scheme_choice_drives_the_effective_mode: applySchemeChoice does not write colorScheme.
- B2 setting_a_theme_for_one_mode_leaves_the_other: writeThemeFor writes both keys.
- B3 a_preview_applies_without_saving: previewTheme calls config.save.
- B4 tint_pane_sidebar_and_motion_persist: setTintWithTheme becomes a no-op.
- B5 a_new_theme_is_saved_under_a_unique_name: uniqueName returns wanted without checking.
- B6 deleting_the_chosen_theme_falls_back_to_default: deleteCustomTheme skips the config fallback.
- B7 an_imported_terminal_theme_joins_the_list: importTheme saves nothing.
- B8 saved_themes_load_at_launch: loadCustomThemes returns before replaceAll.
- B9 ghostty_fixture_parses_its_colours: parseGhostty ignores the foreground line.
- B10 derived_tokens_cover_every_name_and_read_on_their_fills: onFill returns fg unlifted.
- B11 lift_reaches_the_contrast_target: lift returns fg unchanged.
- B12 a_file_without_a_background_is_refused: a missing background falls back to the foreground instead of throwing.
- B13 undo_restores_the_previous_scheme: current() for scheme returns the new choice.

## Not done in this pass
- No break logs: the battery rules forbid running nsh test, so no break was run.
- Harness rows and actions were added but are untested.
- src/shell/Shell.tsx:107 reads tintWithTheme from the store; layout.ts provides it.

## Requests
See docs/evidence/tsx/store/REQUESTS.md, section "Nex (store)": scaffold (await restore; theme.json surface tokens), shell and ui (swatch tokens, motion values).

## Line counts
     152 src/store/appearance/custom.ts
     109 src/store/appearance/index.ts
      26 src/store/appearance/layout.ts
      38 src/store/appearance/model.ts
      19 src/store/appearance/motion.ts
      94 src/store/appearance/presets.ts
     154 src/store/appearance/themes.ts
     208 src/store/config/migrate.ts
      94 src/services/color.ts
     161 src/services/themeImport.ts
    1055 total


## Powered run (store), verified
Logs: docs/evidence/tsx/store/powered/ (test-<file>.log, break-<n>.log, check-store.log).

| file | result | log |
|---|---|---|
| appearance_modes.test.ts | 6 passed, 0 failed | powered/test-appearance_modes.log |
| custom_themes.test.ts | 6 passed, 0 failed | powered/test-custom_themes.log |
| theme_import.test.ts | 7 passed, 0 failed | powered/test-theme_import.log |

Fixes made in this run:
- custom_themes: the importer row was a plain variable, so the row never re-read it. It is now a signal (tests/store/appearanceRows.ts). The cause was in my harness; the store was not at fault.
- appearance_modes: the scheme test now also asserts appearance() is dark after the dark press (the spec's required check).
- store: dark() is now reactive (appearance() === "dark"). It was untracked, so components read it stale.

Settings status line: src/pages/settings/appearance/index.tsx:13 reads appearance.dark() as a JSX child in the component body. AGENTS.md says body reads are untracked, so the line stays stale. The store flips correctly (appearance_modes passes with dark|dark). Fix for settings (their file): use a prop accessor, e.g. value={() => (appearance.appearance() === "dark" ? t("settings.appearance.dark") : t("settings.appearance.light"))}, as in src/showcase/platform/device.tsx:19.

Breaks applied (each: one edit, one named test run with --filter, restored byte-identical):
- break-1: src/store/appearance/themes.ts applySchemeChoice: setColorScheme(scheme) -> void scheme. Fails appearance_modes > the_scheme_choice_drives_the_effective_mode.
- break-2: src/store/appearance/custom.ts uniqueName: no check against taken names. Fails custom_themes > a_new_theme_is_saved_under_a_unique_name.
- break-3: src/services/themeImport.ts parseGhostty: background line ignored. Fails theme_import > ghostty_fixture_parses_its_colours.

Not run in this pass: the other dry breaks (B1-B13 in this report's plan), and the tests of other areas.
Checks: nsh check 0 type errors; rules.mjs ok; no raw colour in src/store or src/services; no file over 500 lines in my areas.
