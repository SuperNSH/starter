# NSH starter (~/nsh/starter): evaluation

## How this was checked

- I merged about 900 raw findings into the list below. Duplicates were common: i18n came up about 15 times, the comment-length rule about 12, the telemetry gate 6, file logging 6, and the locale and appearance persistence issues 4 each.
- I read the cited code for every **High** finding and for roughly 60 of the **Medium** ones. The tree is a git repo at `bf83f8e`, and the only local change is `tests/smoke/pages.test.tsx`. Items marked **[verified]** were confirmed against the source. Medium items without that mark have exact file:line citations that matched where I sampled, but I did not re-open each one.
- Some findings described scratch copies (`scratchpad/work*`) or session events: crates.io outages, MCP timeouts, parallel agents editing the same files, "not a git repo". I dropped those. I also dropped findings that the current tree disproves (see the end).

## Overall assessment

**What is solid**
- **Architecture discipline.** `tests/architecture.rs` enforces:
  - imports point one way;
  - `unsafe` stays in `native/`;
  - files stay under 500 lines;
  - screen folders share one shape;
  - every language file has every key.
- **Breadth.** 24 showcase screens plus the app pages, with headless tests for each screen. Pure-logic modules have real unit tests: viewport math, the multiuser LWW model, the DSP pyramid, inflate, PNG and JPEG, and command-bar ranking.
- **Real platform work.** It goes beyond gpui-starter's floor in places:
  - native system readers on macOS and iOS;
  - a notch floater and click-through windows;
  - a live multiuser relay;
  - real audio through `AudioPlayer`;
  - JPEG decoding with EXIF orientation;
  - selection, move, delete, rename and pinch on the infinite canvas.

**What is weak**
1. **Docs claim more than the code does.** File logging, the panic hook, the root error boundary, drain-on-shutdown, the telemetry consent gate, status-bar tasks and the capability "degraded" state are all marked ported. None of them exists or is wired.
2. **A few real correctness bugs:**
   - the crop panic in the image editor;
   - "Stop input" leaves the microphone recording;
   - a revoked package shows as Verified;
   - one bad op stalls a collab room for every later joiner;
   - the desktop app menu is never restored after leaving the Platform page.
3. **Persistence gaps in the app shell.** The language and light/dark choices are lost on relaunch. A newer-schema config is silently downgraded and rewritten.
4. **Tests that cannot fail.** Several assertions pass on the empty or default state: the remote-screen status, the multiuser op log, the gallery Delete enable, the meter, and the header fade.
5. **Unenforced rules.** Raw hex and two-line comments are rules with no check in `tests/architecture.rs`. The i18n rule is broken repo-wide.

---

## High

1. **Image editor: a crop left pending survives "New image", and Apply then reads outside the image** **[verified]**
   - **Evidence:** `commit()` never clears `crop` (`src/showcase/image_editor/state.rs:202-213`). The "New image" button calls `ed.commit(...)` directly (`panels.rs:245`). `Image::crop` reads `self.get(r.x+x, r.y+y)` with no bounds check (`doc.rs:168-176`), and `get` indexes `px` directly (`doc.rs:83-86`).
   - **Why it matters:** Open a large image, draw a crop, press New image, then Apply crop. The app panics, or reads the wrong pixels when x wraps into the next row.
   - **Fix:** Clear `crop` in `commit`, or in the New/Open paths. Have `apply_crop` reject a rect that does not fit the current image. Add a test.

2. **Audio: "Stop input" does not stop the microphone** **[verified]**
   - **Evidence:** The button only flips `l.running` (`src/showcase/audio/view/live.rs:177`). `stop_mic` and `cancel_recording` are not called on that path.
   - **Why it matters:** The microphone keeps recording after the user pressed stop. This is a privacy issue. Separately, `mine.set(started.is_ok())` runs only after the start future resolves (`live.rs:17` in the spawn). If the section unmounts during the permission wait, the unmount cleanup sees `false` and never cancels. The recording then has no owner, and the process-wide recorder gate stays claimed (`vendor/nsh-microphone/src/recorder.rs:272-293`).
   - **Fix:** Call `stop_mic` when input stops. Track a pending start, and cancel it on unmount or source switch. Add tests that assert the fake recorder stopped.

3. **Remote screen: a revoked record shows "Verified" and Apply stays enabled** **[verified]**
   - **Evidence:** `delivery_status` (`src/showcase/remote_screen/view.rs:33-37`) ignores `RevocationFacts.package_revoked` (`delivery.rs:37`). The shipped `packages/remote-screen/.nsh/delivery/state.json:20` has `"package_revoked": true`. `short_sha` slices `&sha[..12]` with no length check (`view.rs:133-135`), so a short or malformed sha panics the screen build. The test's `wait_for("text:Verified")` also matches the fact-row label, so it cannot fail.
   - **Fix:** Derive the status from `package_revoked`. Make `short_sha` safe for short input. Assert on the status by test id.

4. **Collab relay: one malformed op permanently stalls every later join** **[verified]**
   - **Evidence:** The server stores any JSON `Value` as an op (`tools/collab-server/src/lib.rs:197-209`) and sends the whole log in `Welcome` (`lib.rs:189-192`). The client decodes `Welcome { ops: Vec<Op> }` all at once, and `decode` returns `None` on any failure (`src/showcase/multiuser/live/wire.rs:31-33, 57-59`). The pump then drops the message silently (`live/mod.rs:163`), so the page stays at Joining.
   - **Fix:** Validate ops on the server, or decode ops one at a time and skip bad ones. Add a test that sends `{}` and checks that a late joiner still connects.

5. **Platform page replaces the shell's application menu and never restores it** **[verified]**
   - **Evidence:** `desktop_card.rs:61-64` calls `set_application_menu` in an effect with no cleanup. The shell re-sets its menu only when `dark()` changes (`src/shell/chrome.rs:80-84`).
   - **Why it matters:** After leaving the page, the macOS menu shows the demo's File/Help items. Their handlers write to a disposed signal, and the shell's Command Palette, Undo/Redo and navigation menus are gone.
   - **Fix:** Restore the shell menu in a `cleanup`, or have the shell own the menu and merge the page's items into it.

6. **Docs claim file logging, a panic hook and a root error boundary that do not exist** **[verified]**
   - **Evidence:** `logging::init_file` and `default_dir` have no callers. The doc at `logging.rs:152` says the shell calls them. There is no `set_hook` anywhere in `src`, and `catch_error` is used only under `src/showcase/errors`. Yet `docs/gpui-starter-parity.md:11,37,44,45` marks lifecycle panic capture, file logging with its path on Diagnostics, crash handling and the error boundary as ported, and `README.md:33` repeats the file-logging claim. `docs/architecture.md:87` admits the logging is not wired, so the docs contradict each other.
   - **Fix:** Either wire them (`init_file(default_dir())` in `startup.rs`, a panic hook that writes to the log, `catch_error` around the page in `shell/page.rs`) or correct the parity rows. `default_dir()` also requires `HOME` before its Windows `APPDATA` branch (`logging.rs:153-159`), and `init_file` does not create the directory.

7. **Telemetry switch gates nothing, defaults on, and the parity doc claims a consent gate** **[verified]**
   - **Evidence:** `telemetry_enabled` is read only by Settings and Diagnostics. `analytics.rs:76` defers the gate to "the real sink", which does not exist. `AppConfig::new` sets it to `true`. Parity row 38 says "same consent gate". gpui-starter defaults telemetry to disabled.
   - **Fix:** Default to `false`, gate the sinks now, add a test, and fix the doc.

---

## Medium

### App shell, store and services

- **Language choice is lost on relaunch** **[verified]**
  - **Evidence:** `set_app_locale` (`src/store/locale.rs:22-26`) only sets rust-i18n and the signal. `AppConfig` has no locale field, and `startup.rs` restores no locale.
  - **Fix:** Add the field with a migration, save it in `set_app_locale`, restore it in `startup.rs`, and add a relaunch test.
- **Light/dark choice is lost on relaunch, and Diagnostics' Theme row is always "system"** **[verified]**
  - **Evidence:** `appearance::toggle` (`appearance.rs:12-18`) never saves. `config.theme` is never written after its default.
  - **Fix:** Persist the choice in `toggle` and restore it in `restore`, or delete the field and the row.
- **A newer-schema config is silently downgraded and rewritten** **[verified]**
  - **Evidence:** `migrate` accepts `Some(1..)` (`config.rs:115`), and `load` saves whenever the stored version is not 1 (`config.rs:73-76`). An unreadable config is replaced on the next save with no quarantine (`config.rs:79-84`).
  - **Fix:** Refuse versions above `SCHEMA_VERSION`, quarantine unreadable documents, and test both.
- **Partial configs get blank defaults** **[verified]**
  - **Evidence:** `#[derive(Default)] #[serde(default)]` gives `theme ""` and `telemetry false`, while `new()` gives `"system"` and `true` (`config.rs:20-55`). `peek()` uses the derived default too.
  - **Fix:** Implement `Default` by delegating to `new()`.
- **A failed secret-store read clears remember_session** **[verified]**
  - **Evidence:** In `session.rs:61-73`, the `Err` branch sets `token = None`, then falls into `remember(false)`. One transient keychain error signs the user out on every later launch. Restore can also overwrite a sign-in that completes during the read.
  - **Fix:** Clear the flag only on a clean "no token" or a rejected resume. Add a generation check.
- **Tasks dropped with their owner stay Running forever**
  - **Evidence:** `tasks.rs:1-3` says tasks outlive the screen that started them, but `spawn_task` uses owner-scoped `spawn` (`tasks.rs:7-46`). A disposed owner leaves the record Running and the handle in `LIVE`. `cancel_all` ("drain on quit") is called only from a Diagnostics button.
- **The macOS menu has no Edit menu**
  - **Evidence:** `chrome.rs:102-143` builds App, View, Go and Window only.
  - **Why it matters:** On macOS, standard text shortcuts depend on the Edit menu, so copy and paste may not work from the keyboard. Verify on a Mac.
- **Phone vs desktop chrome uses two different rules**
  - **Evidence:** The shell picks its layout by width (`shell/mod.rs:42-44`). Pages pick by platform (`shell/page.rs:26`). A desktop window narrower than 700 pt shows the tab bar with desktop page chrome. No test covers that combination.
- **The command palette cannot be opened by touch**
  - **Evidence:** Every entry point is a keystroke or a desktop-only control (`page.rs:162-169`). The palette is fixed at 560 pt wide (`palette.rs:101`).
- **Page titles stay English in zh-CN**
  - **Evidence:** `PAGE.title` and `summary` are literals (for example `pages/settings/mod.rs:20-21`), read by the sidebar, tabs, header and palette.
- **First-run save would overwrite the config with defaults**
  - **Evidence:** `first_run.rs:43-47` saves `AppConfig::new()` whole. The flow is not wired yet, so this is latent. `first_run.rs:19-20` falsely says the shell checks it.

### Image editor

- **PNG inflate has no output cap** (decompression bomb)
  - **Evidence:** `inflate::zlib` runs before the size check (`png.rs:76`), and `inflate.rs:108-143` grows its output without bound.
  - **Fix:** Pass `(stride+1)*h` as a cap into inflate.
- **tRNS is ignored for gray and RGB images** **[verified]**
  - **Evidence:** It is used only for palette indices (`png.rs:115`).
- **Export always writes PNG**
  - **Evidence:** `panels.rs:167-168` encodes PNG whatever extension the user picks. The encoder writes stored (uncompressed) DEFLATE blocks.
- **Blur averages alpha** although the doc says alpha is kept.
  - **Evidence:** `filters.rs:66-68` (doc) against `filters.rs:112-136` (code). Transparent pixels also darken their opaque neighbours.
- **Filters rerun on every slider move and pointer move**
  - **Evidence:** `stage.rs:105-117`, sized for the 240 px sample but used on images up to `OPEN_MAX` 800 px. Not measured.
- **Undo does not resync the filter controls** (`state.rs:224-233`), which gpui-starter tests. The status line also goes stale after Undo.

### Multiuser and collab-server

- **Refused reason is erased on the next tick** **[verified]**
  - **Evidence:** `open` sets `wanted=false` and `Refused` (`live/mod.rs:205-206`). The next `pump` resets any status other than Off back to Off (`live/mod.rs:129-134`). The test checks before any tick runs.
- **The demo bots' ops are uploaded to the shared room** **[verified]**
  - **Evidence:** `receive` → `share` (`session.rs:342-357`). This contradicts the copy at `view/live.rs:167`.
- **Undo overwrites a newer remote edit** **[verified]**
  - **Evidence:** `undo` (`session.rs:236-241`) replays the inverse with a fresh stamp and no check of the register's current stamp.
- **"Work offline" does not gate the real socket** **[verified]**
  - **Evidence:** `set_offline` changes only the simulated network. `share` queues whenever `link.wanted` is true (`session.rs:253-258`).
- **No connect timeout or keepalive.** A half-open socket stays "Connected" forever.
- **The relay is unbounded and unauthenticated** **[verified]**
  - **Evidence:** Rooms are never removed (`leave`, `lib.rs:223-239`). Logs and `seen` grow forever. There is no Origin check, no size cap and no duplicate-peer check (gpui-starter has one). `COLLAB_HOST=0.0.0.0` exposes all of this to the LAN.
- **A remote Lamport clock near `u64::MAX` overflows the local `+= 1`** (`model/mod.rs:205, 226`).
- **Every 100 ms tick recomputes full-board digests**, and history, undo and `seen` grow without bound (`view/panels.rs:282-306`, `session.rs:115`).
- **The op-log test cannot fail.** Its "Ada " check matches the presence bar (`tests/multiuser.rs:146-155`).

### Infinite canvas

- **The 20k field likely does not fit at the zoom floor**
  - **Evidence:** `ZOOM_MIN` is 0.02 (`viewport.rs:5-6`). 417 clusters on a 21-column grid at `SPACING` 1820 span about 38k world units, and a 708 pt-tall board at 0.02 shows about 35k. This is computed, not measured. The only Fit test uses the 5k field.
- **Next cluster frames stale bounds** **[verified]**
  - **Evidence:** `clusters` is set only in `generate` (`content.rs:173`). `translate` and `delete` never update it.
- **The mouse wheel zooms with no modifier**, against the hint "Ctrl or ⌘ + scroll to zoom" and against gpui-starter **[verified]**
  - **Evidence:** `board.rs:153`.
- **Band select and bulk delete are quadratic** **[verified]**
  - **Evidence:** `sel.contains` in a loop (`state.rs:184-190`), and `ids.contains` inside `edges.retain` (`content.rs:262-263`). Selecting the whole 20k field and pressing Delete is about 10^8 comparisons on the UI thread.
- **The canvas closure clones the whole painter op list every frame** (`board.rs:63`).
- **Rename rebuilds the full scene on every keystroke**, because the board signal uses `SignalEquals::Never`.
- **The perf HUD defaults on** (`state.rs:76`). gpui-starter shows its timing line only in debug builds.
- **Test gaps:**
  - the zoom-about-pointer test sends the wheel to the board's center, so a center-anchored zoom would also pass;
  - the select test regex accepts "0 notes selected".

### Canvas page

- **The image-crop specimen never draws at its shipped size** **[verified]**
  - **Evidence:** The gate needs a height of at least 12 + 4·64 + 28 = 296, but the canvas is 280 (`canvas_image.rs:49, 72`). The photo is 128×64.
- **The outlined `stroke_text` specimen never draws** **[verified]**
  - **Evidence:** The gate needs height > 133 + 40 = 173, but the canvas is 170 (`canvas_text.rs:55, 72`). The specimen test checks captions only.
- **The zoom clamp desyncs pan** **[verified]**
  - **Evidence:** Pan scales by the requested factor even when zoom is clamped (`world.rs:209-213`), and the pinch fold does the same.
  - **Fix:** Scale pan by `new_zoom / old_zoom`.
- **Play is enabled after a video load error** **[verified]**
  - **Evidence:** `loaded` includes `error` (`media.rs:103, 148`).
- **The node-graph marquee selects by node center**, while the doc and gpui-starter select by intersection (`node_graph.rs:36-43`).
- **Six canvases claim touches on start**, so a phone user cannot scroll the page by touching them. `motion/scrub.rs` already uses `TouchClaim::on_pan`, which is the fix.
- **Raw hex colors in the SVG badge** (`canvas/svg.rs:33-35`).

### Other showcase screens

- **Tutorial:**
  - Step 1 promises search and step 5 promises filters and export; the `query` and `active` signals are never read **[verified]** (`dashboard.rs:27, 29`; `tour.rs:26, 47`).
  - There is no focus trap, and Enter advances the tour globally (`overlay.rs:32-35`).
  - Steps 2–5 are never checked as spotlit, so the chart and filters targets are untested.
- **Motion:**
  - The scroll-linked header fade is inverted: opacity is 0 at rest and 1 while hidden **[verified]** (`header.rs:82-83`). Its test reads only the rest readout.
  - Cancelled pans are committed like releases (`swipe.rs:52-76`, `drag_drop.rs:53-69`).
  - The "Calm motion" switch does not reach the stagger, sequence or keyframe composites.
  - The rotation readout applies `to_degrees()` (`transform.rs:63`). Platforms may already send degrees: per the finding, the iOS mount converts to degrees. Verify on a device.
- **Gallery:**
  - The Primary press counter never changes **[verified]** (`basics.rs:123, 135`).
  - The "Command palette" button sets `menu_open`, which nothing reads **[verified]** (`surfaces.rs:13, 137`).
  - Markdown treats intraword `_` and spaced `*` as emphasis (`markdown.rs:53-58`).
  - The Delete-enable test waits for a label that is always present.
- **Analytics:**
  - The caption says "Top: Web" when there is no paid revenue **[verified]** (`charts.rs:188-196`).
  - Refund-rate rises are colored green, and its delta is a relative % rather than percentage points **[verified]** (`kpis.rs:20-24`, `model.rs:271`).
  - Sparklines plot 0 on days with no orders.
  - CSV export reports "Copied" without checking the clipboard answer.
  - On a phone, the sort can sit on a hidden column.
- **Data:**
  - The pull-to-refresh spinner clears at once because loaded pages already exist **[verified]** (`feed.rs:336-341`).
  - Feed edits never expire.
  - Refresh failures over loaded pages are silent.
  - Comments show "No comments yet" while loading or after an error **[verified]** (`item.rs:138`).
  - The devtools status colour is frozen because the closure reads with `with_untracked` **[verified]** (`devtools.rs:200`).
  - `in_flight` leaks if a request is cancelled during the latency wait **[verified]** (`fake_api.rs:230-247`).
  - The header Refresh and pull-to-refresh paths are untested.
- **Forms:**
  - "Saved" shows after a failed submit, because the check uses the attempt count **[verified]** (`settings.rs:149`).
  - Color swatches sit outside the picker and are inert **[verified placement]** (`rows_inputs.rs:103-110`).
  - The draft autosave never rewrites a reverted form and is not cleared on success **[verified]** (`screen.rs:91-100`).
  - Return in any field submits the whole form.
  - Raw hex swatches (`rows_inputs.rs:70`).
- **Lists:**
  - Sending a chat message opens a permanent gap in the window **[verified]** (`chat.rs:148-150` sets `newer_until` to the sent id).
  - "Jump to card 1500" passes a card number to `scroll_to_index`, which takes a row index on a 3-column grid with about 667 rows **[verified]** (`grid.rs:17, 134, 159`).
  - The grid header shows 0-based row indices.
  - Directory letters are a hand-kept list that silently drops names.
  - The star toggle does not expose its state to screen readers.
  - The chat test copies the loaders into macros, so it does not test the real ones.
- **Overlays:**
  - Invite pushes a hard-coded "New person", drops the email, and two invites produce duplicate keys **[verified]** (`menus.rs:184-200`).
  - "Copy link" and the toast "Retry" report success without doing anything **[verified]** for Retry.
  - Sheet detents are hand-rolled although nsh-base 0.7.1 has `detents()`.
  - The page wraps its own `page_scroll` inside a `Frame::Scrolls` page.
  - The dock and resizable panels overflow at 390 pt.
- **Music:**
  - Play after an album ends replays its last track and ignores the queue **[verified]** (`player.rs:142-154`).
  - One speaker failure silences the rest of the session **[verified]** (`output.rs:156-160`: `off` is never reset).
  - The seek slider sends an audio seek on every drag step.
- **Audio (beyond item 2 above):**
  - A loop ending at the clip's end may go silent after the first pass.
  - The playhead snaps back on each speaker report.
  - The microphone sink decimates without an anti-alias filter (`mic.rs:31-41`).
- **System:**
  - Values the machine does not report are filled from the simulated state, and `tick` drains the simulated battery **[verified]** (`platform.rs:202-220`). The battery ring and the "About N min left" text show fake drain on machines with no battery (`widgets.rs:90, 121`).
  - The CPU, memory and network widgets show seeded noise with no Simulated label.
  - On iOS, volume and mute show as Supported, but every write fails with a toast.
  - The notch floater never follows screen changes.
- **Native vs app:**
  - The web build likely panics: `today()` uses `std::time::SystemTime::now()` **[verified]** (`rows.rs:324`), which panics on wasm32-unknown-unknown.
  - The stepper's native side ranges 0..20 and the app side 0..1,000,000.
  - The native popup and date picker show a value when the signal is `None`.
- **AI chat:**
  - The rename box survives a conversation switch, so Save renames the newly opened chat.
  - The New chat test can hit the welcome row, which shares its label.
- **Errors:**
  - Repeated Raise reuses one `AppError` id, so one Dismiss clears every copy.
  - "Looks good." stays visible after a later edit makes a field invalid.
- **Platform:**
  - Speech `End { error }` is ignored, there is no stop control, and the start button is not gated on availability **[verified]** (`speech_card.rs:68-80`).
  - The parallel tests assert English while the locale test switches to zh-CN in the same process.

### UI library (`src/ui`)

- **The multiline field's 96 pt floor is overwritten** **[verified]**
  - **Evidence:** `min_h(96)` is set before `frame()`, which then sets 44/36 (`field.rs:31, 82`).
- **Every sheet is 320 pt wide and full height, bottom sheets included** **[verified]** (`sheet.rs:24-26`).
  - **Related:** `p_4()` after `p_safe_area()` overrides the safe-area insets.
- **Touch targets are under the 44 pt floor the code itself states:** Small buttons and icon frames are 40 pt, calendar cells 32 pt, steppers 32 pt, carousel and pagination 36 pt.
- **App toasts have no close control and vanish after 5 s.** "Swipe to dismiss" is hard-coded English and is shown on desktop too.
- **Sign-in fields have no bound accessible name**, and errors have no Alert role or live region.
- **Headings have no heading role** (`ui/text.rs`).
- **Accessibility labels are hard-coded English:** carousel, pagination, resizable, color and toast.
- **Parameters typed `&'static str` block runtime-translated text.**
- **Eight `ui` items have no callers.**

### CI and tooling

- **The TypeScript job's build step has no `shell:`, so no pipefail** **[verified]**
  - **Evidence:** `.github/workflows/ci.yml:188-199`. `nsh build 2>&1 | tee build.log` takes tee's exit status. The later `nsh test` lessens the risk.
  - **Fix:** Add `shell: bash`.
- **`tools/collab-server` tests never run in CI.** It is its own workspace.
- **No `--locked` on cargo commands.**
- **Unpinned `curl | sh` installers, and `fetch-siblings` uses `--no-package-lock`.**
- **`new-app.sh` leaves behind a lot of showcase material:**
  - `tests/multiuser/relay.rs` and `tests/fixtures`;
  - the dependencies zune-jpeg, tungstenite and web-sys;
  - 2.8 MB of WAVs;
  - the `collab-server` and `status` recipes, and doc links that point at deleted files.
- **`rename.sh` accepts ids with hyphens**, which CI rejects for Android.
- **Versions disagree:** `nsh.json` says 1.0.0, while Cargo and CI say 0.1.0 **[verified]**.
- **The home scroll indices in three vision suites are wrong**, and nothing catches it because vision suites run in no gate.
- **`tests/remote_screen.rs` panics without a sibling `../nsh-query` or `../query` checkout** **[verified]** (`:99`).
- **The Android `classes.dex` is committed** with no source in the repo and no hash check.

### Docs

- **Parity rows overstated beyond item 6:**
  - drain on shutdown;
  - status-bar tasks and degraded state;
  - capability degraded/reason;
  - Cmd+Y redo (the code binds `mod+shift+z`);
  - connectivity via the HTTP seam, which has no callers;
  - "persistent inbox" (the inbox is memory-only, capped at 50);
  - "hot-reloadable themes" (palettes are compiled in with `include_str!`);
  - analytics, AI chat, devtools, query playground, gallery and tutorial marked "ported" despite their gaps.
- **README says nsh-query and nsh-form come from crates.io**, but `Cargo.toml` uses `vendor/` paths.
- **`docs/coverage.md` is a 0.4.0 snapshot** that still lists shipped controls as planned.

---

## Low (kept only where clearly true)

- **Dead code:**
  - `Range::label` (analytics);
  - `Conflict.obj`;
  - `Block::Code.closed` (read only by tests);
  - the `transition(phase)` parameter, which is ignored;
  - the unused seams: http, analytics, `breadcrumb`, the validation helpers, `init_file`.
- **Inaccurate comments:**
  - `AppError.id` doc reads "Ids it within the queue";
  - doc comments say "100%" where the home zoom is 64%;
  - a stale NSH 0.6.0 reference in `world.rs`;
  - wrong file paths in test headers;
  - a stale `allows_webviews` line reference.
- **Comments over two lines.** The rule is unenforced. Either add the check or narrow the rule.
- **CSV quoting** handles commas only.
- **Window-dependent display:**
  - message times and the "today" date are UTC with no label;
  - `-0.0%` deltas show as a decline.
- **Copy is reported as done although the clipboard answer is dropped:** errors, AI chat, image editor, clipboard card, and the markdown `open_url`.
- **Small layout and accessibility issues:**
  - the spinner dot sits 1 pt off its ring's axis;
  - spacing bars are drawn at 4× their label;
  - the KPI plots all share the label "Trend";
  - sort headers do not announce their direction.
- **Logging and security nits:**
  - the display name is logged on every config save (`startup.rs:38-44`);
  - mock `resume` trusts any well-formed token.
- **Robustness:**
  - PNG chunk arithmetic is unchecked on wasm32;
  - `items()` can underflow on page 0;
  - the pager guard is claimed but missing.
- **Inefficiency in idle or repeated work:**
  - the upload, toast and loading timers tick while idle;
  - the calendar rebuilds its grid for every cell.

---

## Dropped as false or obsolete

- **"capabilities test asserts `!declared("network")` and fails":** it now asserts `!declared("fs")` (`capabilities.rs:105`).
- **"The starter is not a git repository":** it is a git repo at `bf83f8e`.
- **Session-process findings:** crates.io outages, MCP timeouts, parallel agents editing the same files, `rsync` mtimes, scratch-copy test failures, work lost to a restart, `/tmp` backups. These are not properties of the repo.
- **"Missing `zune-jpeg` dependency" and "missing `audio` capability":** both are present now (`Cargo.toml:22`, `nsh.json`).

---

## Remaining parity gaps vs gpui-starter

### Feasible on NSH 0.7.1

- **Persistence:**
  - locale with system-locale detection;
  - light/dark choice and theme name;
  - a persisted notification inbox;
  - config quarantine and atomic writes;
  - window bounds already use `restore_bounds`.
- **Diagnostics stack:**
  - file logging wired, with its path shown on Diagnostics;
  - a panic hook into the log;
  - a root `catch_error` boundary;
  - drain on quit;
  - telemetry off/local/remote modes with a consent gate;
  - a crash-report store (an in-app hook is enough).
- **Accessibility layer:**
  - heading and Alert roles;
  - polite live regions via `announce_for_accessibility`;
  - accessible names on inputs;
  - 44 pt targets.
- **App menu:** an Edit menu and Hide/Services items, through `set_application_menu`.
- **Command palette and status bar:**
  - a status bar with tasks, errors and connectivity;
  - page-jump shortcuts;
  - palette availability and disabled reasons.
- **Collab relay hardening:**
  - a duplicate-peer check;
  - a server-side board with LWW and tombstones, sending a compact snapshot;
  - caps, Origin check and room tokens.
- **Gallery:**
  - a section registry with search;
  - the missing sections: Kbd, shimmer, description list, input group, charts, chrome parts;
  - spinner and empty state moved into `ui/`.
- **Image editor:**
  - an Arrow tool and a separate annotation layer;
  - JPEG export;
  - interlaced PNGs;
  - pinch zoom.
- **Shaders:** an FPS readout, zoom-to-fit, opening a model, and a runtime-error surface with retry.
- **Analytics:** a refreshing phase, density toggle, top-pages panel, row selection and geometry tests.
- **Canvas:**
  - tabbed demos with a live-region status;
  - multi-select in the shape editor;
  - bezier edges in the node graph;
  - pan and reset on the text and image specimens.
- **Query lab:** the request and cache policies, `select`, mutation reset and the activity log.
- **Devtools:** the dashboard with sort, filter, a mutations view and actions.
- **Microphone page:**
  - a device list;
  - permission check and open-settings;
  - cancelling a pending start;
  - a gain control.
- **Sign-in and auth:**
  - a provider chooser, expiry and Escape;
  - email/TOTP and an OIDC/PKCE seam.
- **Tutorial:** a cross-page tour (steps that carry a route) and a fade-in.
- **Motion:** presence, interruptible transitions and scroll bounce.
- **Release and docs:**
  - `SHA256SUMS` and third-party notices;
  - `SECURITY.md`.
- **Linux and Windows system controls:**
  - BlueZ and PulseAudio over D-Bus;
  - WMI brightness and `IAudioEndpointVolume`;
  - these need native code in the starter but nothing new from NSH.
- **Menu-bar charts:** real CPU and memory metrics; macOS `host_statistics` is already used in the notch.
- **Pull requests to the vendored siblings:**
  - nsh-query `OnlineManager` should read `network()`;
  - the microphone gate needs a drop guard and a non-terminal `dispose`;
  - secure-storage listener liveness after `stop()`;
  - nsh-form `Option` reads for removed array rows.

### Not possible on NSH 0.7.1 (as reported; worth re-checking against nsh-core before closing)

- **A true focus trap and focus restore for overlays.** The finding reports no focus-trap or restore-focus API in nsh-core 0.7.1, so only an approximation by making the page behind inert is possible.
- **Shortcut hints that are real bindings inside nsh-base menus.** `menu_item` has no shortcut field. Bindings must go through the app keymap separately.
- **Testing a second-instance deep link.** nsh-testing 0.7.1 cannot deliver a second launch, so the forwarding path can only be verified by hand.
- **Reading back rendered pixels in headless tests.** Shader demos can only be verified by their compile result and readouts.
- **Pinch anchored to the pointer in the canvas world board.** `GestureEvent` carries only `value` and `velocity`, with no focal point.
- **System state (battery, volume, brightness, radios, focus) from NSH itself.** NSH exposes none of it, so it stays per-platform native code in the starter. That code exists for macOS and iOS but is limited on Linux and Windows.
- **The 0.7 crates.io releases of nsh-query, nsh-form, nsh-secure-storage and nsh-microphone.** Until the siblings publish builds against 0.7.1, they must stay vendored. This is not an NSH limitation but it blocks removing `vendor/`.
