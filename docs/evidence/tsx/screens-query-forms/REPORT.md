# screens-query-forms: TSX port report

Battery mode: nothing was compiled, linked or run. Every check below is a read, an edit, or a `tsc --noEmit` type check. Test files were written, never executed.

## Rust changes

None. Not compiled (battery): no Rust file was touched.

## Type check

Command: `/Users/hmziq/Library/Caches/nsh/typescript-7.0.2-darwin-arm64/package/lib/tsc -p tsconfig.json --noEmit`. Output went to a temp file and was filtered to my folders.

Current result in my files (showcase/forms, showcase/data, showcase/query_lab, showcase/lists, tests/forms*, tests/data*, tests/query_lab*, tests/lists*):

- 5 errors, all "new translation key not in the generated type", all fixed by regenerating the translations types on a build (UNVERIFIED (battery)):
  - `query_lab.retries.log_failed`, `query_lab.retries.log_ok`, `query_lab.retries.result_ok` (src/showcase/query_lab/retries.tsx)
  - `lists.chat.send` (src/showcase/lists/chat.tsx)
- Errors in other areas were not touched (pre-existing, out of scope).

## Locales

New keys only, in the screen's own pair:
- locales/query_lab.en.yml, locales/query_lab.zh-CN.yml: query_lab.retries.log_failed, log_ok, result_ok.
- locales/lists.en.yml, locales/lists.zh-CN.yml: lists.chat.send. (lists.chat.older was dropped: legacy loads older messages on scroll, there is no button.)

Forms and data used existing keys only.

## Screen: forms

Ported: SignUp (validated form with nsh-form, async username check with debounce, stale-answer drop, server refusal on a field, OTP code verdict, rich bio editor, date/time/select/combobox/radio/slider/switch/color/number fields, draft autosave and restore, dirty back guard with discard) and Settings (load from Storage, save with error mapping, dirty guard). Files: src/showcase/forms/{mod.tsx, view.tsx, chrome.tsx, rules.ts, draft.ts, signup_form.ts, signup_rows.tsx, signup_profile.tsx, signup_verify.tsx, signup.tsx, settings.tsx}. Harness: tests/forms_app.tsx. Tests: tests/forms.test.tsx (18).

| Legacy test | TSX test | Planned break |
|---|---|---|
| the_birth_date_calendar_names_its_weekdays | same | Drop the weekday header from the birth-date calendar; no "Mo" text appears. |
| the_birth_date_sheet_spans_the_phone_screen | adapted: sheet selected by role:dialog (unverified: the date picker popup may not carry that role), measured against forms-stack | Narrow the sheet to 300 px; the width check fails. |
| errors_wait_for_submit_then_follow_edits | same | Make shownError ignore attempts; errors show before submit. |
| return_in_a_field_moves_on_instead_of_submitting | same | Make onSubmit call handleSubmit instead of focusing the next field. |
| a_failed_submit_scrolls_the_first_failing_row_into_view | same | Remove the scroll into view in the focus-first-invalid path. |
| the_username_check_debounces_and_drops_stale_answers | same | Set USERNAME_DEBOUNCE_MS to 0; the stale answer then wins. |
| a_taken_username_reports_after_the_check | same | Remove "ada" from TAKEN_USERNAMES; no "taken" hint. |
| submitting_focuses_the_first_invalid_field | adapted: verified by typing into the first invalid field after submit | Skip link() registration; focus never lands. |
| a_taken_answer_shows_while_the_field_keeps_focus | same | Clear the answer on focus; the hint disappears. |
| a_server_error_lands_on_its_field_and_clears_on_edit | same | Put the refusal on the form root instead of the field. |
| submitting_creates_the_account | same | Skip clearDraft on success; the draft survives. |
| a_reverted_edit_rewrites_the_draft | same | Skip the remove-when-equal-to-EMPTY branch in saveDraft. |
| a_swatch_picks_its_color | same | Make the swatch press a no-op. |
| the_draft_autosaves_and_restores | same | Remove the autosave effect; the stored draft stays empty. |
| the_seeded_draft_restores_the_pickers | same | Ignore plan/region in loadDraft. |
| the_dirty_guard_blocks_back_until_discarded | same | Let back pop when dirty; the discard prompt never shows. |
| a_failed_settings_save_does_not_say_saved | same | In the catch, set saved anyway. |
| settings_loads_saves_and_guards | same | Skip Storage.setItem; the reload check fails. |

Left out / deviations: none beyond the sheet selector above (no testID on the date picker sheet in nsh/base 0.10.1).

## Screen: data

Ported: feed (infinite pagination through a List, optimistic like with rollback, offline banner, failed state with retry, skeletons, pull-to-refresh), post detail (query for the post and its comments, optimistic like, add comment with invalidation, revision and refreshing text), devtools (latency and failure switches, offline switch, cache log that ticks), and the post route in view.tsx. Files: src/showcase/data/{mod.tsx, queries.ts, state.ts, feed.tsx, item.tsx, devtools.tsx, view.tsx}, and src/services/fakeApi.ts (data owns it). Harnesses: tests/data_app.tsx, tests/data_feed_app.tsx. Tests: tests/data.test.tsx (10).

| Legacy test | TSX test | Planned break |
|---|---|---|
| pagination_loads_more_pages | same | getNextPageParam returns undefined; no second page. |
| an_optimistic_like_rolls_back_when_the_write_fails | same | onError skips revertLike; the heart stays liked. |
| the_offline_banner_shows_and_writes_fail_while_offline | same | Hide the offline banner; the test looks for it. |
| comments_still_loading_are_not_called_empty | same | Drop the isSuccess guard; "No comments" shows while loading. |
| posting_a_comment_invalidates_the_detail_queries | adapted: comment input selected by label: (legacy used text:) | Remove the invalidation in addComment onSuccess. |
| a_stale_detail_serves_its_cache_and_then_revalidates | same | Set staleTime to Infinity; no revalidation. |
| retry_recovers_a_failed_feed | same | retry: 0; the feed stays failed. |
| the_devtools_list_the_keys_the_feature_loaded | same | recordQuery as a no-op; the log stays empty. |
| the_feed_banner_shows_when_the_device_is_offline | same | Ignore online() in the banner condition. |
| (new: no legacy test; the legacy pull-to-refresh is feed.rs `on_refresh`) a_pull_to_refresh_refetches_the_feed | new | Skip refreshFeed() in onRefresh: the request count does not rise. |

Deviations:
- Pull-to-refresh is ported from feed.rs (edits cleared, refetch, spinner until data lands or fails). Legacy has no test for it, so the TSX test is new.
- Remount in the test is done by alternating wrapper components around DataPage, not by navigation.
- tests/trace/data.test.tsx already existed in the repo. I did not change or run it. The legacy repo has no tests/trace folder (the grep matched "retrace" in a legacy test), so there were no legacy trace tests to port.
- fakeApi.ts checked against legacy fake_api.rs by reading: PAGE_SIZE 10, DETAIL_TTL_MS 2000, default latency 100 ms, and the failure rule (failEvery divides requests; offline wins) match. Not run.

## Screen: query_lab

Ported: stale/cache card, retry card (with the legacy log lines), polling card, dependent query card, paged card (keepPreviousData), infinite card, mutation card (optimistic add with rollback), prefetch card, cancel card, HTTP card (through services/http send), and the inspector (registry, filter, sort, mutation log, bulk actions). Files: src/showcase/query_lab/{mod.tsx, view.tsx, api.ts, registry.ts, parts.tsx, http.ts, http_card.tsx, queries.ts, state.ts, caching.tsx, cancel.tsx, retries.tsx, paging.tsx, mutation.tsx, inspector.tsx}. parts.ts was merged into parts.tsx and deleted. Harness: tests/query_lab_app.tsx (installs FakeHttp through useClientForProcess). Tests: tests/query_lab.test.tsx (17) and tests/query_lab_units.test.tsx (9 unit tests: api 3, registry 3, parts 2, http 1).

| Legacy test | TSX test | Planned break |
|---|---|---|
| a_fresh_cache_serves_a_remount_and_a_stale_one_loads_again | same | Set staleTime to 0 on the clock observer; a fresh remount still refetches. |
| data_turns_stale_after_its_stale_time | same | Ignore staleTime; the badge never turns stale. |
| a_retry_recovers_after_n_failures | same | retry: 0; the run stops at the first failure. |
| a_retry_gives_up_after_its_last_attempt | same | retry: 10; it never gives up. |
| polling_refetches_on_its_interval_until_turned_off | same | refetchInterval always set; polling never stops. |
| the_dependent_query_waits_for_its_user | same | enabled always true; it fetches before a user is picked. |
| pagination_keeps_the_previous_page_while_the_next_loads | same | Drop placeholderData; the page goes blank while loading. |
| the_infinite_query_loads_more_until_the_end | same | getNextPageParam always returns a page; the end never shows. |
| an_optimistic_add_rolls_back_when_the_server_refuses | same | Skip the rollback in onError; the optimistic row stays. |
| an_optimistic_add_is_kept_when_the_server_accepts | same | Remove the optimistic row on success; the added todo disappears. |
| invalidation_refetches_the_shown_details | same | Make Invalidate a no-op. |
| a_hover_prefetches_so_the_press_shows_at_once | same: prefetch on onMouseEnter of a View around the choice; test hovers | Remove the onMouseEnter prefetch; the detail reads only on press. |
| cancel_drops_a_running_load | same | Skip cancelQueries; the load finishes and counts. |
| the_inspector_lists_keys_and_removes_one | same | Make Remove a no-op. |
| the_devtools_count_filter_and_sort_the_registry | same | Ignore the filter in registry(). |
| the_devtools_list_mutations_and_the_bulk_actions_clear_them | same | Reset all keeps the mutation cache; the count stays at 1. |
| the_http_card_fetches_through_the_seam_and_shows_failures | same | Show "answer" even when the request fails. |

Unit tests (tests/query_lab_units.test.tsx):
| Legacy unit test | TSX test | Planned break |
|---|---|---|
| api.rs: pages_number_their_items_in_order | same | items() starts at 0. |
| api.rs: the_price_walk_is_deterministic_and_near_100 | same | Widen the wobble to ±50; the range check fails. |
| api.rs: each_user_has_their_own_projects | same | projectsOf ignores the user. |
| registry.rs: the_registry_sorts_by_each_column | same | Ignore direction in the age sort. |
| registry.rs: the_filter_keeps_one_status_and_loading_covers_both | same | Keep only loadingWithData in the filter. |
| registry.rs: the_summary_counts_the_prefix_only | same | Count all entries, not the prefix. |
| parts.rs: ages_read_in_whole_seconds | same | age() rounds instead of floors. |
| parts.rs: lab_keys_share_one_prefix | same | key() drops the "lab" prefix. |
| http.rs: a_preview_pretty_prints_json_and_cuts_long_bodies | same | Drop the 8-line cut. |

Deviations and reconstructions:
- Registry status order (loadingWithData < loadingEmpty < success < failure < cancelled < idle) is reconstructed to satisfy the legacy sort test.
- "hits" in the inspector is approximated as dataUpdateCount - 1. TanStack Query has no cache-hit counter; legacy counted hits itself. Not verified.
- The retry keys are new (see Type check).

## Screen: lists

Ported: switcher (testIDs lists-tab-*), orders table, quotes (3000 rows, sortable by name, price, change, virtualized List), tree (TreeOf), calendar (weekends disabled through a predicate), grid (stars kept by id in a set; multi-column List, numColumns 3), chat (windowed history loaded from both ends; receive, latest, draft and send), pager (500 entries, 10 a page), carousel (five covers). Files: src/showcase/lists/{mod.tsx, view.tsx, data.ts, chat_data.ts, orders.tsx, quotes.tsx, tree.tsx, calendar.tsx, grid.tsx, chat.tsx, pager.tsx, carousel.tsx}. Harness: tests/lists_app.tsx. Tests: tests/lists.test.tsx (10).

| Legacy test | TSX test | Planned break |
|---|---|---|
| chat_pages_stay_contiguous_with_the_window | same (pure: same page functions and window sequence) | olderPage starts at held (not held-1): a duplicate at the seam. |
| sorting_a_column_orders_the_rows | same | sortQuotes ignores the descending flag. |
| the_grid_header_counts_cards_from_one_and_a_star_says_it_is_on | adapted: star state read from the "★"/"☆" text, not selected() | Start the visible range at 0. |
| a_scroll_past_the_screen_keeps_the_stars_with_their_cards | adapted: same star-count checks | Key stars by visible index instead of id. |
| the_start_loader_brings_new_messages_without_jumping | same (List load triggers used: top = older, end = newer) | Prepend the received message at the top. |
| a_sent_message_brings_the_unloaded_newer_ones_with_it | same | send() skips loading the newer page first; a gap opens. |
| loading_older_messages_appends_at_the_top | same | Append older messages at the bottom. |
| picking_a_day_selects_it_and_weekends_refuse | same | disabledMatcher returns false for weekends. |
| choosing_a_page_shows_its_rows | same | Ignore the page for the row offset. |
| a_switcher_chip_opens_its_view_by_test_id | same | Remove testID lists-tab-quotes. |

Deviations:
- Chat "older" loads through the List's top edge (onLoadMoreAtStart), not a button; the legacy test scrolls, so it matches.

## Left out

- The legacy trace measurement lines (none in legacy tests/trace; tests/trace/data.test.tsx already existed and was not changed).

## UNVERIFIED (battery)

- Nothing has been run. Every test above is written but unexecuted, so every expected result is a claim, not evidence.
- Translations types not regenerated: 5 type errors listed under Type check.
- Navigation back guard (forms), Storage behaviour (forms settings), focus-first-invalid (forms), and the date sheet's width (selected by role:dialog, unverified).
- List scroll behaviour: scroll-to-load (data feed, lists chat/grid), virtualization counts, and the chat window (lists).
- The prefetch on mouse enter (query lab).
- Pull-to-refresh: the drag gesture and when the spinner clears (data).
- Query lab HTTP tests depend on the FakeHttp seam via useClientForProcess.
- The inspector hits approximation.
- fakeApi.ts agreement is by reading only.


## Battery-mode update (dry work, UNVERIFIED where marked)

- Forms test 26 `the_username_check_debounces_and_drops_stale_answers`: strengthened (after the stale check, typing "ada" again must not show "taken" at once). Ran and passed on current code; alt break (stale-answer guard removed) ran and fails (`break-26.log`). Planned break (debounce 0) does not fail: log kept as `break-26-planned-debounce0-not-failing.log`.
- Forms test 28 `submitting_focuses_the_first_invalid_field`: NOT changed. The 0.10 test API has no focus query on an accessibility node (`AccessibilityNode` has no `focused`; `focused` at .nsh/types/nsh/test.d.ts:501 is on WindowState only), and `press` cannot type into the focused input. Needs a test API for keyboard focus; still failing to break.
- Query lab devtools placeholder: built in an `effect` with a zero-delay timer, reference kept, removed on first mutate (only that one) and in cleanup. Test `a_remounted_mutation_card_leaves_one_idle_row` passed (query_lab 18/18, log `query-lab-run-6.txt`) before the battery change. Break for it: NOT run yet.
- Lists older loader (`loading_older_messages_appends_at_the_top`): NOT changed. Legacy default `load_more_threshold` is 1 viewport (nsh-core-0.9.0/src/element/virtual_list.rs:443-445), chat sets none in either. Still open: compare how many pages the legacy loader appends during the scroll with app.count before/after.

### Commands to run once power is back
- `/Users/hmziq/.local/bin/nsh test tests/query_lab.test.tsx` (UNVERIFIED for the battery-mode edits: none since run 6)
- `/Users/hmziq/.local/bin/nsh test tests/forms.test.tsx --filter the_username_check_debounces_and_drops_stale_answers`
- `/Users/hmziq/.local/bin/nsh test tests/lists.test.tsx --filter loading_older_messages_appends_at_the_top`

### Breaks pending (dry)
- Query lab remount break: remove the `placeholder` removal line in the effect cleanup (`src/showcase/query_lab/mutation.tsx`); expect `a_remounted_mutation_card_leaves_one_idle_row` to fail; save `break-<n>.log`.
- Forms break 26 planned (debounce 0): does not fail; logged as not failing.
- Forms break 28: blocked (no focus API).


## Powered run (verified)

Per file, one run each (logs in `powered/`):
- tests/lists.test.tsx: 9 passed, 1 failed (`loading_older_messages_appends_at_the_top`) — `lists-older-after-gap-fix.log`, `tests_lists.test.tsx.log`
- tests/forms.test.tsx: 18/18 — `tests_forms.test.tsx.log`
- tests/data.test.tsx: 10/10 — `tests_data.test.tsx.log`
- tests/query_lab.test.tsx: 18/18 — `tests_query_lab.test.tsx.log`
- tests/query_lab_units.test.tsx: 9/9 — `tests_query_lab_units.test.tsx.log`
- tests/vision/lists.test.tsx 2/2, tests/vision/forms.test.tsx 4/4, tests/vision/data.test.tsx 1/1, tests/trace/data.test.tsx 1/1 — matching `tests_*.log`
- `nsh check`: no type errors. `node scripts/rules.mjs`: ok. tsc on the repo: 0 errors. No file of mine over 500 lines; no raw colour in my folders.

Breaks run (each restored; logs in `powered/`):
- query_lab remount: placeholder removal removed from the card cleanup → `a_remounted_mutation_card_leaves_one_idle_row` FAILS (`break-remount-cleanup.log`).
- forms 26 planned (debounce 0) → test still PASSES (`break-forms-26-debounce0.log`). Not killable through the UI: `usernameHint` only shows an answer whose name matches the field, so a stale "ada" answer never shows even with no debounce. The earlier alt (stale-answer guard removed) still fails (`break-26.log`).
- forms 28: still no break (0.10 has no focus query on accessibility nodes; `press` cannot type into the focused input).

## Lists older loader: root cause (partly fixed, test still failing)

- Fixed (fidelity): the TSX chat bubble wrapper had `gap-1`; legacy's bubble has none (chat.rs:53-92). Removed. Row pitch now matches legacy: legacy m280→m250 = 59.3 px/row; TSX m265 at -110 vs legacy -122 at the same start.
- Measured: TSX and legacy both prepend 281..295 on the first scroll step (onLoadMoreAtStart). A single -1200 drag moves TSX content 1174 px (the scroll distance). Legacy moves its content about 2500 px: the prepend shifts the view, the older page (239..225) then loads inside the drag, and msg 226 lands at y=64.
- Cause (nsh runtime, not a TSX file): nsh-core 0.10 keeps the visible rows when rows arrive above an inverted list (`nsh-core-0.10.1/src/core/list.rs:1527-1534`, `keeps_visible_rows_at`: keeps unless `loads_at_start` and the view is at the start). Legacy 0.9 showed the arrivals while the view was at the start (its test `nsh-core-0.9.0/src/core/list.rs:3532`). In the TSX drag the prepend lands after the view has left the start, so the rows stay in place and the older loader never fires within -1200.
- Not changed: the expectation (`text:msg 226` after -1200) stays as in legacy.
- Needs a decision: an upstream nsh-core change (arrivals show when the start loader fires during a scroll, as 0.9 did), or a TSX-side decision. Report to coordinator.
