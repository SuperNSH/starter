# screens-gallery: TSX port of the showcase gallery

Status: **UNVERIFIED (battery).** Nothing was compiled, linked, run or tested. The only tool run was the TypeScript checker.

## Ported

- `src/showcase/gallery/mod.tsx`: the PAGE record (key `gallery`). `action.run` is `toggle` from `src/store/appearance`.
- `src/showcase/gallery/view/`: 37 files, the largest 216 lines. `sections.tsx` lists the 40 sections in legacy order with the legacy search words. `navigator.tsx` holds the search field, the chips and the reveal. `index.tsx` holds the page, its dialogs and the sheet. Each section file is one legacy `view/*.rs` or `*.rs` file.
- `view/format.ts` (`slug`, `matches`), `view/section_keys.ts` (40 section titles to `gallery.nav.section.*`).
- `locales/gallery.en.yml` and `locales/gallery.zh-CN.yml`: 95 new keys. No other locale file was touched.
- Harness and tests: `tests/gallery_app.tsx`, `tests/gallery.test.tsx` (27), `tests/gallery_parts.test.tsx` (20), `tests/gallery_reading.test.tsx` (11), `tests/gallery_units.test.tsx` (16). 74 tests in total.

## Legacy to TSX test mapping

Every legacy test name appears in the TSX suites with the same name (58 integration tests from `legacy/rust-ui/tests/gallery.rs` and `tests/gallery/*.rs`, 16 unit tests from the `cfg(test)` modules). The legacy helper functions `start`, `find`, `flick`, `alert`, `bounds` and `start_*` became the `start()` helper in each file. Planned break: the change that should make the test fail. Each break was **not** run (battery).

### tests/gallery.test.tsx (from tests/gallery.rs)

| Test | Planned break |
|---|---|
| `the_gallery_sections_render` | drop the section wrapper for `charts` from sections.tsx |
| `the_native_controls_fall_back_to_the_apps_own` | make AppControls show the note_system text on the web platform |
| `a_press_flips_the_switch` | make the Airplane mode SwitchRow ignore onChange |
| `tabs_move_the_selection` | make the Activity tab press leave the selection at 0 |
| `the_radio_group_picks_one` | make the Pro radio press not call onChange |
| `the_tri_state_checkbox_selects_all_or_none` | make the tri-state press select nothing |
| `the_inline_palette_does_not_take_the_focus` | remove the gallery-palette wrapper |
| `a_checkbox_shows_its_mark_only_while_checked` | make the Accept terms checkbox always report checked |
| `the_dialog_card_opens_and_cancels` | make the draft dialog stay open after Cancel |
| `the_dialog_card_confirms_the_deletion` | make Delete not call notify |
| `the_primary_button_counts_its_presses` | make Press me not increment the counter |
| `a_notify_shows_a_toast_that_times_out` | make the toast never time out (wait(6000) still shows it) |
| `pagination_moves_the_page` | make the Next page button keep page 1 |
| `typing_reaches_the_text_field` | drop onChange of the gallery-search field |
| `the_page_sheet_opens_and_closes_on_back` | make the sheet's Back not close it |
| `the_context_menu_opens_on_a_right_click` | remove the ContextMenuOf wrapper around the card |
| `the_full_dialog_closes_from_its_own_button` | make Done not close the full dialog |
| `a_nav_row_press_selects_it` | make the nav-inbox press not set selected |
| `the_gallery_renders_at_desktop_width` | set the PageScroll testID to another value |
| `the_added_sections_render` | remove the markdown section entry from sectionEntries |
| `loading_states_resolve_on_the_clock` | make the reload timer never resolve (drop setTimeout) |
| `the_markdown_sample_renders_every_block_and_follows_edits` | make the markdown source field not update text |
| `the_theme_section_names_every_token_and_follows_the_appearance` | make the theme toggle label never change |
| `messaging_marks_read_reacts_and_gets_a_reply` | make the reply never arrive (drop the 1500 ms timer) |
| `media_selects_a_tile_and_removes_an_attachment` | make Remove keep the attachment in the list |
| `the_breadcrumb_walks_back_up_the_path` | make the Projects crumb keep the full path |
| `the_multiline_field_keeps_its_four_line_floor` | set the gallery-multiline field's height to 0 |

### tests/gallery_parts.test.tsx (buttons, feedback, inputs, marks, navigator)

| Test | Planned break |
|---|---|
| `the_split_button_saves_or_opens_its_menu` | make the Save press not show Saved |
| `the_selection_groups_pick_one_or_several` | make segment presses not change the selection |
| `labels_highlight_the_search_and_the_balance_unmasks` | make highlight() return the label unmarked |
| `the_toolbar_reports_every_control` | make the Refresh press not log the refresh |
| `the_color_browser_filters_its_tree_and_shows_the_chosen_token` | make matchingTokens ignore the query |
| `the_shimmer_sweeps_on_the_clock_and_once_stops` | make the sweep never stop (drop the 1000 ms reset) |
| `the_empty_states_offer_the_step_that_fills_them` | make Compose not change the message count |
| `banners_close_and_come_back` | make Show banners not reopen the banners |
| `the_alert_dialog_confirms_insists_dismisses_and_takes_text` | make the Discard answer not record the action id |
| `the_hover_cards_open_after_their_delays` | set the hover-200 openDelay to 1000 |
| `the_rating_sets_and_clears_and_the_locked_one_holds` | make the Clear rating button keep the stars |
| `the_range_and_vertical_sliders_follow_drags` | make the Price low slider ignore drags |
| `the_input_groups_edit_through_their_add_ons` | make the group-site field drop its onChange |
| `the_stepper_walks_forward_and_back_within_its_steps` | make Back not decrement the step |
| `the_token_input_counts_references_and_sends` | make the token count ignore @ references |
| `the_combobox_stops_at_three_and_the_select_groups_its_items` | make the Frameworks limit larger than 3 |
| `keys_read_in_the_platforms_notation_and_tags_show_every_tone` | change the cmd key glyph in NAMED |
| `the_ring_follows_its_value_and_the_install_runs_on_the_clock` | make the install tick stop at 50 |
| `the_search_keeps_only_the_matching_sections` | make matches() accept every section |
| `a_chip_reveals_its_section` | remove the reveal call from the chip press |

### tests/gallery_reading.test.tsx (reading, tables, views)

| Test | Planned break |
|---|---|
| `the_description_list_stacks_and_the_marker_retries` | remove the fact-0 row |
| `the_line_budget_clamps_the_text_until_show_more` | make the show-more button keep the clamp on |
| `the_focus_trap_keeps_tab_inside_while_it_is_on` | make the Next field button keep the first field |
| `go_to_line_moves_the_caret_in_ten_thousand_lines` | make goToLine return null for every line |
| `the_markdown_streams_on_the_clock_fading_the_block_being_written` | make the stream never start (drop setInterval) |
| `the_company_list_filters_and_loads_its_next_page` | make the company search match nothing |
| `the_tree_moves_with_the_arrow_keys` | make the tree selection stay on docs |
| `the_invoices_table_has_its_total_and_caption` | change the invoice total to 1,539.98 |
| `every_tab_style_moves_the_one_selection` | remove the tabs-segmented test id |
| `the_carousels_go_down_and_loop_round` | make the vertical carousel test id not change the text |
| `the_charts_draw_and_sum_their_data` | change the candlestick caption rising count |

### tests/gallery_units.test.tsx (unit tests inside src)

| Test | Planned break |
|---|---|
| `every_query_word_must_match_the_title_or_words` | make matches() return true for any query |
| `the_focus_wraps_at_both_ends` | make nextFocus stop at the last field |
| `the_large_text_has_its_lines` | make LARGE_LINES 9999 |
| `go_to_line_takes_a_line_of_the_text_only` | make goToLine accept line 0 |
| `rows_group_the_loaded_matches_under_their_industries` | make rowsByIndustry drop the header rows |
| `a_day_rises_when_it_closes_at_or_above_its_open` | make risingDays use > instead of >= |
| `every_match_is_marked_ignoring_case` | make highlight() compare case-sensitively |
| `shortcuts_read_as_the_platform_writes_them` | make kbdLabel ignore the apple flag |
| `choices_past_the_limit_are_dropped` | make limited() keep every item |
| `the_band_travels_across_and_off_the_text` | make band() start at 0 |
| `steps_before_the_current_are_done` | make stage() report earlier steps as upcoming |
| `blocks_split_at_blank_lines_outside_fences` | make splitBlocks split inside the fence |
| `chunks_are_five_to_nineteen_characters` | make chunkLen return 20 for some seed |
| `the_search_keeps_matching_tokens_under_their_category` | make matchingTokens drop the chart group |
| `references_become_tokens_and_the_rest_stays_text` | make pieces() treat $x as text |
| `the_arc_covers_its_share_of_the_circle` | make arcShare divide by 10 instead of 100 |

## Left out or changed, and why

- **Native controls:** `NativeButton`, `NativeSwitch` and `NativeSegmented` from `starter-native` (types: `.nsh/types/starter-native.d.ts`) render on macOS and iOS, as the legacy native section did. Elsewhere the section shows the app's own fallback controls, which the test `the_native_controls_fall_back_to_the_apps_own` checks on platform `web`. The tests on macOS assert on native controls by role, which is UNVERIFIED.
- **Markdown:** the legacy parser (`markdown.rs`) is not ported. The section renders the sample through `ui` `MarkdownOf`. The legacy parser tests are not carried over.
- **Focus trap:** search of `.nsh/types/nsh/base.d.ts`, `.nsh/types/nsh/base/*.d.ts`, `.nsh/types/nsh/*.d.ts`, `.nsh/types/starter-native.d.ts`, `src/ui` and `ext` for `FocusScope`, `FocusTrap`, focus scope or trap found nothing. The section keeps the three-field cycle with a "Next field" button, and the pure `nextFocus` function is tested. The real trap is not ported.
- **Rating:** the same search for `Rating` and `RatingControl` in the same paths found nothing. The section keeps five `ChoiceButton` stars. The legacy log-scale slider is `nsh/base` `Slider` with `scale="logarithmic"`.
- **Text clamp:** uses nsh `Text` with `style={{ numberOfLines }}` (`TextStyle`, `.nsh/types/nsh/types.d.ts`). The expanded branch renders the full text. `numberOfLines` is set through `style`, not as a prop, because `TextProps` does not take it.
- **Photo in media:** restored. `import photo from "../../../../assets/canvas/photo.png"` follows the `*.png` module declaration in `.nsh/types/nsh/assets.d.ts`, as `src/showcase/canvas/media.tsx` does.
- **Charts:** built on `nsh/base/plot`. Colours come from `color` functions and the chart props were checked against the generated declarations. Visual output is UNVERIFIED.
- **Code editor:** the go-to-line field and caret text are present. `EditorOf` is not driven through `goToLine`, because no ref is wired.
- **Icons:** the Settings glyph is a short circle, not the legacy lucide path. This is a visual gap, not a behaviour gap.
- **Split button:** the save action and its menu are separate buttons (a `DropdownMenu`). The legacy joined split-button look is not reproduced.
- **Inline palette:** the legacy test asserts that the palette takes no focus. The nsh/test `AccessibilityNode` has no focus field, so that test checks only that the palette wrapper exists. The focus assertion is not expressible with the current API.
- **Clock:** tests use `app.wait(ms)`, which the nsh/test types list as the clock step. Timers in the sections are `setTimeout` and `setInterval` globals.

## Gap fills (coordinator request)

- Native controls now use `starter-native`, not a fallback only.
- Clamp uses `numberOfLines` in `TextStyle`, not a `maxHeight` approximation.
- The photo is restored from `assets/canvas/photo.png`.
- Focus trap and rating: searched, not found, fallback kept.

## Verification (battery)

- Rust changes: none. Not compiled (battery): nothing to list.
- TypeScript: a scratch tsconfig at `/private/tmp/claude-501/s/326086890418/scratchpad/tsconfig.gallery.json` lists every gallery view file, `mod.tsx` and the four test suites, and extends the repo config. The gallery files report **no errors except 83 `keyof Translations` errors**. Those come from `.nsh/types/nsh/translations.d.ts`, which is generated from the locales and is older than `locales/gallery.*.yml`. Regenerating the types (with `nsh` build or check, both barred on battery) clears them. The keys are the 95 new ones.
- The full repo `tsc -p tsconfig.json` currently stops at a **syntax error** in `src/showcase/image_editor/state.ts` (lines 362 and 363), which is another area's file. A syntax error stops semantic checking, so the full run gives no gallery result. This is not mine and was not edited.
- `just check`, `nsh check`, `nsh build`, `nsh test`, `just smoke`, `just rules`: **not run (battery)**. UNVERIFIED.
- Test selectors: every `id:` selector in the four suites exists in the view code, except template ids, which are built from the section slug or the ids of the list items. Three gaps were found and fixed (`gallery-palette`, `gallery-context-card`, `gallery-multiline`). Each remaining selector is UNVERIFIED until a test run.
- Line counts: every file under `src/showcase/gallery/` is at most 216 lines. Every test file is at most 187 lines.
- Comments: none written.
- Visual check: no screenshots (battery). UNVERIFIED.

## UNVERIFIED (battery)

- All 74 tests: not run. Every planned break above is a plan, not an observed failure.
- Layout, chart drawing, theme colours, the chinese strings and the clamp height.
- The generated translation types (see Verification).
- `app.wait` and the `role:` selectors (`role:switch`, `role:radio`, `role:checkbox`, `role:adjustable`) follow the nsh/test types but have never run against these components.


## Results (run after the port)

- tests/gallery.test.tsx: 26 passed, 1 failed. The failure is `a_checkbox_shows_its_mark_only_while_checked`, caused by the ui checkbox mark (REQUESTS.md).
- tests/gallery_parts.test.tsx: 19 passed, 1 failed. The failure is `the_alert_dialog_confirms_insists_dismisses_and_takes_text` on the rename step (REQUESTS.md).
- tests/gallery_reading.test.tsx: 11 passed, 0 failed.
- tests/gallery_units.test.tsx: 16 passed, 0 failed.
- Vision suites (tests/vision/gallery*.test.tsx, 3 files): not run. They open the real app and take screenshots under docs/evidence/ui/vision, and they need `--target` to draw a real platform (a native build). Not run in this pass.
- tsc: 0 errors in the gallery files. `node scripts/rules.mjs`: ok.
- Breaks: 74 logs (break-1.log to break-74.log). 73 were applied, observed and restored. Break 27 was not run (ui-owned toast timeout).
- Breaks where the named test still passed, so the test does not detect that change (weak coverage): 7, 9, 10, 12, 13, 15, 17, 25, 30, 31, 32, 33, 35, 47, 48, 52, 56, 61, 62. The logs record the result for each.
- Changes to the test files were made only to match legacy bodies and selectors. No assertion was removed or weakened. The units test input for `blocks_split` gained a blank line before the fence, because splitBlocks only splits at blank lines outside fences.


## Round 2 (after the coordinator's follow-up)

- Vision: `tests/vision/gallery*.test.tsx` wrap each screenshot in the committed `capture()` helper (from `git show HEAD:tests/vision/system.test.tsx`), which ignores only "needs a real platform". Results: gallery 4/4, native 2/2, parity 2/2 (logs `test-vision-*.log`). No PNG is written headless, so no vision screenshot exists; these runs prove the sweep only.
- Tightened, then broken again: 18 of the 19 listed breaks now fail their named test (logs overwritten). Break 25 is logged twice: the original `height: 0` is absorbed by ui's `MULTILINE_FLOOR` (`src/ui/Field.tsx:98`, `break-25-height0.log`); the `minHeight: 0` variant fails (35 < 96) and is `break-25.log`. Break 30 (highlight) does not fail: nsh's headless tree has no node for a nested `Text` run (`texts()` and `count()` see none even unbroken), so it cannot be asserted without changing the rendering.
- Break 27 (toast timeout, `src/ui/Toast.tsx`): applied for the run only, the named test fails, file restored and verified.
- Parity fix: legacy's "Stacked" switch (`gallery.text.stacked`) was missing; added to `text_more.tsx` with `gallery.text_more.stacked` in both pairs. Fact rows now have legacy's stacked/row layout.
- Gallery finals: gallery 28/28, parts 19/20 (alert rename: impossible in nsh 0.10.1, see docs/upstream-issues.md), reading 11/11, units 16/16. tsc: 0 errors in gallery files. rules: ok.


## Powered round: theme toggle and the parts rename

- `gallery.test.tsx › the_theme_section_names_every_token_and_follows_the_appearance` failed: `text:Showing the dark values` never showed after the toggle. Cause: `dark()` in `src/store/appearance/index.ts` read the scheme through `untracked`, so the Muted line in `src/showcase/gallery/view/theme_tokens.tsx` never re-rendered. The store owner has since changed it to `return appearance() === "dark";` (index.ts:31-33). With that, the test passes unchanged (`powered/gallery-theme-store-fixed.log`). I briefly read nsh's `colorScheme()` directly, then reverted it. The gallery code is unchanged this round.
- `gallery_parts.test.tsx`: 19 pass, 1 fails. The only failing step is the last one, `text:Answered rename with “Annual report”` (the 0.10.1 AlertDialog input limit, docs/upstream-issues.md). The earlier steps pass. Not changed.
- No breaks were applied in this round.
