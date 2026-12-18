# screens-live: TSX port of multiuser, ai_chat, native_vs_app

Mode: BATTERY. Nothing was compiled, linked or run: no cargo, no nsh check/build/test/run. Gates and test runs are UNVERIFIED (battery).

Rust changes: none. Nothing under legacy/ or src/ was changed in Rust. Every Rust change: not compiled (battery) — no entries.

## Checks run

- `tsc -p tsconfig.json --noEmit` (typescript-7.0.2 from the nsh cache), output saved to the scratchpad.
- multiuser: 0 errors (src/showcase/multiuser and tests/multiuser*).
- ai_chat: 13 errors, all "keyof Translations" for new ai_chat.* keys. native_vs_app: 99 errors, all "keyof Translations" for new native_vs_app.* keys. These keys are in locales/*.en.yml but the generated .nsh/types translations only refresh on nsh check. UNVERIFIED (battery) until nsh check runs.
- Other agents' files still show errors (audio, image_editor, query_lab, infinite_canvas tests). Not mine; not touched.
- No test has been run. No screenshot exists.

## multiuser (src/showcase/multiuser/)

Files (lines): mod.tsx (14, PAGE record unchanged, key "multiuser"), view.tsx (52), model.ts (324), net.ts (128), peers.ts (156), session.ts (309), live.ts (240), transport.ts (46), wire.ts (58), state.ts (34), labels.ts (56), board_logic.ts, draw.ts, board.tsx (87), toolbar.tsx (186), presence.tsx (75), network.tsx (101), conflict.tsx (63), replicas.tsx (50), live_panel.tsx (136), log.tsx (53). All under 500 lines.

Ported:
- CRDT replica (model.ts), network with latency, loss, offline outbox/held and replay (net.ts), scripted demo peers (peers.ts), session with undo, log, conflict demo, tick (session.ts).
- Live sync: Rust WebSocket transport replaced by the nsh WebSocket global (transport.ts), wire envelope (wire.ts), reconnect/backoff/ping/join-timeout state machine (live.ts, class LiveSync).
- View: board canvas with pan, tap and drag gestures (board.tsx, board_logic.ts), drawing (draw.ts), toolbar, status, inspector, presence with follow, network controls, replicas, conflict, live panel, op log.
- Locale: no new keys. Every multiuser.* string the port uses already exists in locales/errors.en.yml (see REQUESTS.md). Accessibility names (tool and color buttons, "Undo", "Connect to server") stay English literals, as the legacy did. Log lines stay English, as the legacy format! did.

Deviations (all deliberate, to confirm at run time):
1. Pointer position is sent only while a press is down. The Canvas props have no hover/move event, so the legacy mouse-move cursor sharing is not ported.
2. Wire test "the_envelope_matches_the_server": the cursor check compares parsed numbers, because JSON.stringify cannot keep "1.0".
3. Capability refusal (legacy: the engine's capabilities_json): the hub answers the app's socket with a close code 4403 carrying the same message; transport.ts maps 4403 to a refused link. The real capability check is not exercised headless. The refusal arrives on the first poll, not at construction.
4. Legacy "a_host..." test name kept; the #[ignore] test real_server_carries_an_op_between_two_engines is NOT ported (needs a running collab-server; the web vision test tests/vision/multiuser_live.test.tsx covers the web path).
5. The note text field is found by testID mu-note-text (legacy used the placeholder text).

Test mapping (tests/multiuser.test.tsx, harness tests/multiuser_app.tsx, room server tests/multiuser_hub.ts, app socket tests/multiuser_socket.ts). Planned break = edit one line, run the test, save the log, restore the line.

| legacy test (tests/multiuser.rs) | TSX test | planned break |
|---|---|---|
| the_page_opens_with_the_seeded_board_and_everyone_present | same | in seedBoard, do not apply the third seed op to replica 0: "All 4 replicas agree" must fail |
| a_note_tap_adds_a_note_and_undo_takes_it_back | same | in finish(), skip s.selected = id for the note tool: "selected: note" must fail |
| the_move_tool_moves_by_world_units_and_undo_moves_back | same | in finish(), Move branch: use delta 0: "rect at -10, -40" must fail |
| the_inspector_edits_text_color_and_deletes | same | in Inspector, apply the empty draft instead of draft(): "Agenda" must fail |
| the_pen_and_connector_make_ops_and_delete_leaves_a_tombstone | same | in finish(), remove the connector s.act: "added a connector" must fail |
| the_demo_peers_draw_on_the_clock_and_their_ops_reach_the_log | same | in stepBot, return before execute(): log wait must fail |
| latency_delays_the_peers_copies_until_it_passes | same | in Network.delay, return 1: "3 of 4 replicas differ" at 900 ms must fail |
| offline_edits_queue_and_merge_on_reconnect | same | in Network.setOffline, drop the replay (skip the inFlight.push): "6 replayed" must fail |
| packet_loss_is_resent_and_the_replicas_still_converge | same | in Network.deliver, drop the resend push: "All 4 replicas agree" must fail |
| the_conflict_demo_resolves_the_same_way_everywhere | same | make conflictSettled() return false: "Resolved on every replica" must fail |
| following_a_peer_moves_the_view_and_a_drag_stops_it | same | in tick(), skip the camera update: "view 0, 0" check must fail |
| the_page_works_at_phone_width | same | in finish(), skip the ellipse s.act: "You added an ellipse" must fail |
| two_instances_in_one_room_see_each_others_edits_and_cursors | same | in LiveSync.hear "op", skip mergeRemote: Bo never sees Ana's note |
| a_late_joiner_catches_up_from_the_room_log | same | in LiveSync.hear "welcome", skip the merge loop: Cy stays at 4 objects |
| an_outage_queues_edits_backs_off_and_replays_them | same | in LiveSync.pump, skip the queue flush: "0 queued · 2 sent" must fail |
| a_host_missing_from_the_capabilities_is_refused | same | in transport.ts, map close code 4403 to a close event: "Cannot connect" must fail |
| work_offline_closes_the_live_socket_until_it_is_off | same | in pump's offline branch, skip the offline status: "Working offline" must fail |
| a_silent_server_is_dropped_and_a_stuck_join_times_out | same | in pump, drop the SILENT_MS check: "no answer from the server" must fail |
| undo_leaves_a_newer_remote_edit_alone | same | in Session.undo, drop the holder check: the rect must move |
| the_demo_peers_edits_stay_on_this_board | same | in Session.broadcast, push bot ops onto link.queue: "0 queued · 0 sent" must fail |
| real_server_carries_an_op_between_two_engines (#[ignore]) | NOT PORTED | needs collab-server; see deviation 4 |

Unit tests (tests/multiuser_units.test.tsx, legacy net.rs, peers.rs, wire.rs, view/board.rs, live/mod.rs):
- a_packet_arrives_after_the_latency (net) — planned break: deliver returns everything: the first expect fails.
- offline_queues_and_reconnect_replays (net) — break: setOffline does not replay: replayed stays 0.
- dropped_ops_are_resent_until_they_arrive (net) — break: lost packets are not resent: delivered count mismatch.
- the_peers_edit_and_every_replica_converges_once_quiet (peers) — break: stepBot never plans: ops_seen stays under 20.
- drops_and_an_offline_spell_still_converge (peers) — break: setOffline(true) does nothing: agreed() is true at the first check.
- an_op_survives_the_wire_unchanged (wire) — break: decode returns null for ops: fails.
- the_envelope_matches_the_server (wire) — break: encode adds a field: fails.
- a_bad_op_in_the_log_is_skipped_not_fatal (wire) — break: welcome keeps invalid ops: fails.
- a_pen_stroke_is_stored_relative_to_its_box (board) — break: strokeOf keeps absolute points: fails.
- a_tap_makes_the_default_size_around_the_point_and_a_drag_its_box (board) — break: default size 100: fails.
- the_hit_test_takes_the_topmost_and_skips_an_ellipse_corner (board) — break: hitTest scans forward: returns the rect: fails.
- the_backoff_doubles_up_to_its_cap (live) — break: cap 9000: fails.

Model tests (tests/multiuser_model.test.tsx, legacy model/tests.rs, 9 tests, same names). Planned breaks:
- random_delivery_orders_converge_on_every_replica — break: Lww.apply always overwrites (no stamp compare).
- concurrent_writes_resolve_by_clock_then_peer — break: compareStamps compares peer before clock.
- edits_to_different_fields_both_survive — break: one register per object, not per field.
- a_tombstone_hides_the_object_and_a_stale_edit_does_not_revive_it — break: item() ignores deleted.
- a_write_before_its_create_still_lands — break: apply refuses a set whose create is missing.
- the_inverse_undoes_a_local_op — break: inverse() returns null.
- a_connector_needs_both_ends — break: items() includes connectors with null ends.
- a_clock_past_the_limit_is_refused_and_the_local_clock_keeps_counting — break: remove the CLOCK_LIMIT check.
- the_kept_digest_follows_every_merge — break: apply does not update the digest.

Vision: tests/vision/multiuser_live.test.tsx unchanged; its ids and labels match the TSX (mu-live-url, mu-live-name, "Connect to server", "Undo (n)", the counts line). Not run.

## ai_chat (src/showcase/ai_chat/)

Ported: model.ts (MODELS, replies, tokens), markdown.ts (parser and preview), state.ts (Chat with signals, streaming on a timer, stop by run counter, regenerate, rename, delete), labels.ts, conversations.tsx, header.tsx, composer.tsx, render.tsx, thread.tsx, pane.tsx, view.tsx. Locales: ai_chat.en.yml and .zh-CN.yml (13 keys); other ai_chat keys reuse canvas.en.yml.

Deviations:
1. Canned replies and suggestion prompts stay English data, not t(): an exception to the locale rule, same as the legacy text.
2. Follow-the-end scroll of the message list is not ported (no confirmed ListRef scroll API).
3. The keyboard-avoidance (pb_keyboard) is not ported.

Test mapping: tests/ai_chat.test.tsx (harness tests/ai_chat_app.tsx) has the 9 legacy tests of tests/ai_chat.rs under the same names. Planned breaks:
- a_sent_message_streams_to_completion_on_the_clock — break: THINKING_MS stays but stream ends early: the full reply check fails.
- shift_return_breaks_the_line_and_return_sends — break: composer onSubmit sends on shift too.
- stop_halts_the_reply_where_it_is — break: stop() does not bump the run counter.
- a_code_reply_renders_a_code_block_and_copies_it — break: CodeCard copy writes nothing.
- switching_conversations_shows_each_ones_messages — break: open() keeps the previous conversation.
- a_failed_reply_offers_retry_which_recovers — break: retry does not resend.
- regenerate_answers_again_and_copy_takes_the_reply — break: regenerate() does not remove the old reply.
- a_conversation_is_renamed_and_deleted — break: rename() ignores the new title.
- on_a_phone_the_list_and_the_chat_take_turns — break: the width threshold is 0 (list never shown).

Logic tests: tests/ai_chat_logic.test.tsx, 14 tests with the legacy names: markdown.rs (8), model.rs (4), state.rs (2). Planned breaks:
- tokens_join_back_into_the_text — break: tokensOf drops the last token.
- keywords_pick_the_reply_and_attempts_vary_it — break: replyFor ignores attempt.
- an_error_prompt_fails_once_then_recovers — break: the failing reply never recovers.
- an_unknown_model_is_the_default — break: modelOf returns undefined for unknown ids.
- inline_markers_style_their_runs — break: inline() drops bold spans.
- a_lone_star_and_snake_case_stay_text — break: marksItalic matches inside words.
- an_unclosed_marker_styles_the_rest_while_streaming — break: unclosed marker returns plain.
- headings_lists_and_paragraphs — break: list items become paragraphs.
- fenced_code_keeps_its_lines_and_language — break: language dropped.
- an_open_fence_is_a_code_block_still_arriving — break: open fence treated as text.
- a_preview_is_the_first_block_without_markers — break: preview keeps markers.
- seven_hashes_or_no_space_is_not_a_heading — break: heading regex drops the space check.
- titles_come_from_the_first_line_cut_at_a_word — break: titleFromPrompt cuts mid-word.
- clock_time_reads_hours_and_minutes — break: clockTime drops the minutes.

## native_vs_app (src/showcase/native_vs_app/)

Ported: view.tsx (page, dialog, sheet, toast), compare.tsx, rows.tsx, rows_values.tsx, dates.ts. Native components come from starter-native (NativeSwitch with accessibilityLabel, NativePopup, NativeGlassButton, NativeDatePicker, etc.). Alerts and sheets use nsh/base AlertDialog.show (the legacy native_alert is a wrapper over the same call), so no native request is needed. Locales: native_vs_app.en.yml and .zh-CN.yml (about 64 new keys).

Test mapping: tests/native_vs_app.test.tsx, same names as tests/native_vs_app.rs:
- every_comparison_shows_both_sides — break: one row omits its TSX side: the count check fails.
- both_sides_share_one_value — break: NativeSwitch does not get the same value as SwitchRow.
- the_pickers_start_on_the_engines_today — break: DateCompare starts at 1970-01-01 (msOfDay offset): "date: 1970-01-01" must fail.

Planned breaks are run order: edit one line, run, save the log, restore.

## Not done / open

- No test was run; no screenshots taken; tests/vision/native_vs_app.test.tsx unchanged (not run).
- The keyof Translations errors (ai_chat 13, native_vs_app 99) clear after nsh check regenerates .nsh/types. The strings in locales/*.yml are not verified until then.
- Selector grammar to confirm at run time: ">>" descendant (multiuser log), "role:switch[name]", "nth=".

## UNVERIFIED (battery)

- Every test: compiled and run? No. All pass/fail claims in this report are planned.
- Shared state (fixed after coordinator review): the room lives once, in the test engine (tests/multiuser_hub.ts). Each app's WebSocket (tests/multiuser_socket.ts, installed in the harness only) sends its requests to it through host.call("relay", ...) with the hub as the open() handler (host: { handlers: { relay: hub.handler } }). The tests change the hub directly (hub.setDown, hub.setSilent, hub.denied). An app-side listener (host.on) was not used: the hub is the shared state, and it must not be copied into each app engine. ai_chat: no shared state; its harness imports only the view, and its logic tests call pure functions. Still assumed: host.call works in the headless test engine with the app's capabilities (UNVERIFIED, battery).
- Assumption: two open() calls in one test (two_instances..., late_joiner, outage, work_offline, undo) run side by side. Legacy used two engines.
- Assumption: the Canvas draw re-runs when rev() changes (it reads signals inside draw).
- Assumption: TextField/Canvas/Badge/IconButton prop names match the checked types (tsc accepted them).
- Assumption: manual clock default epoch for the date picker.
- Assumption: nsh test helpers app.shows() and expect().toBe() behave synchronously as used.


## Results (final run, this session)

| file | passed | failed | log |
|---|---|---|---|
| tests/multiuser.test.tsx | 20 | 0 | test-multiuser.test.tsx.log |
| tests/multiuser_units.test.tsx | 12 | 0 | test-multiuser_units.test.tsx.log |
| tests/multiuser_model.test.tsx | 9 | 0 | test-multiuser_model.test.tsx.log |
| tests/ai_chat.test.tsx | 9 | 0 | test-ai_chat.test.tsx.log |
| tests/ai_chat_logic.test.tsx | 14 | 0 | test-ai_chat_logic.test.tsx.log |
| tests/native_vs_app.test.tsx | 2 | 1 | test-native_vs_app.test.tsx.log |
| tests/vision/native_vs_app.test.tsx | 0 | 2 | test-vision-native_vs_app.test.tsx.log |
| tests/vision/multiuser_live.test.tsx | 0 | 1 | test-vision-multiuser_live.test.tsx.log |

tsc --noEmit: 0 errors. node scripts/rules.mjs: ok.

Break logs: break-1.log to break-47.log (47 planned breaks; each run confirmed its named test fails, then the file was restored and checked byte-for-byte). Deviations, noted in the logs: break-14 (the stated break cannot fail with equal clocks; reversed the peer tie-break), break-15 (applied as colour written into the pos register), break-22..break-30 as planned, break-23 (submitBehavior="newline" instead of shift-aware send), break-45 (App column label for all rows), break-46 (its named test already fails on baseline at the count step, so the break does not isolate the check).

Impossible or still failing:
- tests/native_vs_app.test.tsx › both_sides_share_one_value: the headless tree has the native switch (layoutTree: native#native-switch-wifi), but it has no role and selectors id:/role:/label: do not match it, and nativeProps() rejects the selector ("name the view of a native() element"). Probe evidence: docs/evidence/tsx/screens-live/probe-nvs.run2.log, probe-nvs.run5.log. Left as written.
- tests/vision/native_vs_app.test.tsx: a screenshot needs a real platform (--target). Not run with --target (not permitted).
- tests/vision/multiuser_live.test.tsx: opens the full web build and needs collab servers on 8798/8799 (tools/collab-server). Times out at 30 s headless.

Other fixes: the multiuser socket ids are per engine and the room is reset in beforeEach (hub is shared across engines in one file); the relay is answered by a host.call stub in modules, so no nsh.json change is needed. The host.call warning still prints from the test bundle (tests/multiuser_socket.ts) because nsh.json has no capabilities.host; it does not affect the stubbed run.
