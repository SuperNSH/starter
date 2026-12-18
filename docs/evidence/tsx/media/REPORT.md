# media report (ext/starter-media)

Status: PARTIAL. The Rust port is written, but NOTHING is compiled or tested. The machine is on battery (coordinator order: no cargo, no nsh check/build/test). Every build claim below is UNVERIFIED (battery). The gates are deferred to a run on power.

Owner: media. Crate: ext/starter-media, `#[native_module("starter-media")]`, import `from "starter-media"`.

## Gates (all deferred)
- `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` in ext/starter-media: UNVERIFIED (battery). Earlier logs from the skeleton only: docs/evidence/tsx/media/cargo-fmt.log, cargo-clippy.log, cargo-test.log (skeleton, 7 tests, before this port).
- `nsh check` at the root (writes .nsh/types/starter-media.d.ts): UNVERIFIED (battery). Not run.
- `nsh build` with no warnings, `nsh test --target macos` for kernel TSX checks: UNVERIFIED (battery).
- Battery-safe TypeScript check, `tsc -p tsconfig.json --noEmit` with the nsh 7.0.2 binary: exit 0, no output. This does NOT cover the new Rust exports, because .nsh/types is regenerated only by nsh check.

## Not compiled (battery): every Rust change in this session
- ext/starter-media/Cargo.toml: added `symphonia 0.6.1` (default-features off; flac, id3v2, mp3, ogg, pcm, vorbis, wav) and `zune-jpeg 0.5.15`. Cargo.lock is STALE: it will update on the next cargo build.
- src/lib.rs: modules bitmap, clip, dsp, live, source, synth; exports and registration of Dsp, Synth, Meter, Clip, Live, Bitmap.
- src/dsp/mod.rs: `pub(crate)` fft, meter, pyramid; `Dsp.SILENCE_DB` const.
- src/dsp/meter.rs: `feed_slice` made `pub(crate)` (one line).
- src/dsp/pyramid.rs: new (port of pyramid.rs.txt), 4 tests.
- src/clip/mod.rs, src/clip/decode.rs: new (Clip class, Column JsObject, decode port with 3 tests).
- src/source.rs: new (Voice, Tone, voice_clip; 2 tests).
- src/live.rs: new (Live class, Span JsObject, SourceKind PropEnum; 5 tests).
- src/synth.rs: new (Synth module with consts and albumLoop/voice; 5 tests, one ignored).
- src/bitmap/{mod,doc,jpeg,png,inflate,filters,paint}.rs: new (Bitmap class, Adjust JsObject, codecs with a Fault enum; tests listed below).
- tests/fixtures/photo.jpg, photo-progressive.jpg: copied from legacy/rust-ui/tests/fixtures (for include_bytes).

## Decision table (interface for the wave-2 screen agents)
Import: `import { Dsp, Meter, Clip, Live, Synth, Bitmap, Adjust, SourceKind } from "starter-media"`. Names are the Rust names converted to camelCase in TS (the macro's convention; cited in cargo sources, class.rs:156).
Signatures below are what the Rust code declares. They are not yet confirmed against a generated .d.ts (UNVERIFIED, battery).

| Legacy kernel | Goes to | Interface |
|---|---|---|
| audio/dsp/fft | Rust `Dsp` (module) | `magnitudes(samples: number[]): number[]`; `bands(mags: number[], sampleRate: number, count: number, low: number, high: number): number[]`; `bandHz(band: number, count: number, low: number, high: number): number` |
| audio/dsp/meter | Rust `Meter` (class) | `new Meter()`, `feed(block: number[], ms: number): void`, getters `rmsDb peakDb heldDb clipped`, `resetClip(): void`; `Dsp.SILENCE_DB` = -60; `Dsp.toDb(level)` |
| audio/dsp/pyramid | Rust, inside `Clip` | not exported on its own; use `Clip.columns` / `Clip.summary` |
| audio/decode | Rust `Clip` (class) | `static Clip.decode(name: string, bytes: Uint8Array): Clip`; throws Error with `code` NOT_AUDIO / NO_TRACK / CODEC / STOPPED / TOO_LONG / EMPTY. TSX picks the locale key (`audio.decode.*`). Max 600 s. |
| audio/decode (clip) | `Clip` | getters `rate channels length seconds`; `columns(from: number, to: number, count: number): Column[]` (from, to in seconds, as f64); `summary(from: number, to: number): Column` (samples); `wav(from: number, to: number): Uint8Array` (seconds) |
| Column | Rust `Column` JsObject | `{ min, max, rms, count }`; an empty span is all zeros |
| audio/source: Voice, Tone, voice_clip | Rust `Synth` (module) | `Synth.voice(rate: number, seconds: number): Clip`; consts `Synth.VOICE_RATE` (8000), `Synth.VOICE_SECONDS` (6) |
| audio/live | Rust `Live` (class) | `new Live(kind: SourceKind)` where `SourceKind` = "voice" \| "tone" \| "mic" (deviation: mic is a third kind); `tick(ms: number)`; `setSource(kind)`; `push(data: number[], sampleRate: number, channels: number)` (PCM16 from the microphone); setters `running`, `gainDb`; getters `rmsDb peakDb heldDb clipped columns bands`; `resetClip()`. `columns` is `Span[]` {min, max}. Deviation: there is no `meter` instance getter; the four meter readings are Live getters. |
| audio/mic (sink) | Rust, `Live.push` | the first channel is kept and stepped down to 16 kHz; capped at 8000 samples |
| audio/speaker, transport, format_seconds, view/* | TSX | light logic, `AudioPlayer` / `Sound.load(bytes)` with `clip.wav(from, to)` |
| music/synth: album_loop | Rust `Synth.albumLoop` | `Synth.albumLoop(album: number): Clip`; 8 s at 22050 Hz (`Synth.LOOP_RATE`, `Synth.LOOP_SECONDS`); silent for an unknown id. Deviation: the function is named `album_loop`, so TS sees `albumLoop`. |
| music/output: LOOP_MS, track_rate, loop_drift, source | TSX | constants and logic; LOOP_MS 8000 is in Synth.LOOP_SECONDS |
| music/player, model, covers, state, view | TSX | light |
| image_editor/jpeg | Rust `Bitmap.decodeJpeg(bytes: Uint8Array): Bitmap` | EXIF orientation applied. Errors: codes NOT_JPEG, DAMAGED, TOO_LARGE. |
| image_editor/png | `Bitmap.decodePng(bytes): Bitmap`, `bitmap.png(): Uint8Array` | interlaced PNGs refused (code DAMAGED) |
| image_editor/doc (ops) | Rust `Bitmap` methods | statics `Bitmap.filled(w, h, rgba: Uint8Array)`, `Bitmap.sample(w, h)`; getters `width height`; `get(x, y): Uint8Array`; `set(x, y, rgba): void`; `pixels(): Uint8Array`; `rotateCw() rotateCcw() flipH() flipV(): Bitmap`; `crop(x, y, w, h): Bitmap`; `fitWithin(max): Bitmap` |
| image_editor/filters | Rust `Bitmap` + JsObject `Adjust` | `Adjust = { brightness, contrast, saturation: number; blur: number; grayscale, sepia, invert: boolean }` (all seven required); `adjust(adj): Bitmap` (copy); `applyRegion(adj, x, y, w, h): void` (in place). The summary text is TSX (locale). |
| image_editor/paint | Rust `Bitmap` (in place) | `stamp(cx, cy, radius, rgba)`, `segment(ax, ay, bx, by, width, rgba)`, `rectOutline(...)`, `ellipseOutline(...)`, `floodFill(x, y, rgba, tolerance): number` |
| image_editor/history, state, stage, toolbar, panels, widgets, view | TSX | light |
| canvas/*, infinite_canvas/*, multiuser/* | TSX | light drawing on the Canvas; multiuser uses the global WebSocket (no Rust, and tools/collab-server stays) |

Colours are `Uint8Array` of 4 bytes (rgba); a wrong length throws a RangeError (code none).

Dropped from the Rust port (light logic, TSX per the rule): `Rect::spanning` (drag-rect normalise and clamp) and its test; `Adjust::summary` and `is_identity` (locale text); the `Speaker` and `Track` pieces.

## Legacy unit tests and their counterparts
(Names are the legacy ones. "ported" means the same name in the new file. None of these has run yet: UNVERIFIED, battery.)
- audio/dsp/fft.rs (4): ported in the skeleton, src/dsp/fft.rs (names kept).
- audio/dsp/meter.rs (3): ported in the skeleton, src/dsp/meter.rs (names kept).
- audio/dsp/pyramid.rs (4): levels_halve_up_to_one_bucket, any_range_matches_a_direct_scan, a_sweep_of_ranges_matches_a_direct_scan, columns_cover_the_range_and_an_empty_range_is_empty: ported, src/dsp/pyramid.rs.
- audio/decode.rs (3): a_wav_decodes_to_its_samples, stereo_mixes_down_to_one_channel, what_is_not_audio_says_so: ported, src/clip/decode.rs.
- audio/source.rs (2): the_voice_is_deterministic_bounded_and_pauses, a_source_pulls_what_it_is_asked: ported, src/source.rs.
- audio/live.rs (3): a_tick_fills_the_history_and_the_spectrum, gain_scales_the_level_and_too_much_clips, stopped_input_holds_still_and_history_is_bounded: ported, src/live.rs (`live.columns` is now `live.history`; `live.meter` is read through its getters).
- audio/mic.rs (2): the_first_channel_is_kept_and_scaled, a_faster_device_is_stepped_down_and_the_buffer_is_capped: ported, src/live.rs (against `Live.push`).
- music/synth.rs (5): every_album_loops_eight_loud_seconds_the_same_on_every_run, albums_differ_in_tempo_and_sound, wav_writes_a_mono_16_bit_header_and_clamps, the_bundled_loops_match_the_generator, rewrite_music_assets (ignored): ported, src/synth.rs.
- image_editor/jpeg.rs (4): a_baseline_jpeg_decodes_to_its_pixels, a_progressive_jpeg_decodes_and_turns_upright, orientation_reads_both_byte_orders_and_defaults_to_upright, anything_else_is_refused: ported, src/bitmap/jpeg.rs.
- image_editor/png.rs (7): a_compressed_rgb_png_decodes_to_its_pixels, encode_then_decode_is_lossless, a_large_image_spans_several_stored_blocks, the_crc_matches_the_standard_check_value, paeth_picks_the_nearest_neighbor, a_gray_png_keys_its_trns_sample_out, what_is_not_a_png_is_an_error: ported, src/bitmap/png.rs.
- image_editor/inflate.rs (4): a_stored_block_comes_back_as_it_is, a_fixed_huffman_block_with_a_back_reference, broken_streams_are_errors, a_stream_past_the_cap_is_refused: ported, src/bitmap/inflate.rs.
- image_editor/doc.rs (7): rotating_clockwise_swaps_the_sides_and_moves_corners, four_quarter_turns_are_the_identity, flips_mirror_rows_and_columns, crop_keeps_the_inside_of_the_rect, fitting_shrinks_only_large_images, the_sample_has_sky_and_hills: ported (src/bitmap/doc.rs). a_dragged_rect_is_normalized_and_clamped: DROPPED (Rect::spanning is TSX).
- image_editor/filters.rs (9): a_region_matches_the_whole_pass_inside_it, brightness_adds_light_and_clamps, contrast_spreads_away_from_middle_gray, saturation_minus_100_and_grayscale_are_gray, sepia_warms_and_invert_reverses, blur_spreads_a_dot_and_keeps_the_total, blur_does_not_darken_next_to_transparent_pixels: ported (src/bitmap/filters.rs). the_default_changes_nothing: ported, without the is_identity check. the_summary_names_what_is_on: DROPPED (locale text is TSX).
- image_editor/paint.rs (6): a_stamp_is_a_disc, a_segment_leaves_no_gaps, rect_outline_draws_edges_not_the_inside, ellipse_outline_touches_its_box_midpoints, flood_fill_stops_at_a_border: ported, src/bitmap/paint.rs (5 tests; the legacy file has 5 tests as well).
- "the_bundled_clip_is_the_voice_the_waveform_draws": not found in the legacy tree; not ported.

## Planned breaks (to run on power; each test gets docs/evidence/tsx/media/break-<n>.log)
1. pyramid: change `(from.div_ceil(size), to / size)` to `(from / size, to / size)`. Expect any_range_matches_a_direct_scan to fail.
2. meter/live: in Live::tick, drop `self.history.pop_front()`. Expect stopped_input_holds_still_and_history_is_bounded to fail.
3. live push: change `MAX_BUFFERED` cap line to `over = 0`. Expect a_faster_device_is_stepped_down... to fail.
4. decode: change `interleaved.chunks(channels)` mean to `frame[0]`. Expect stereo_mixes_down_to_one_channel to fail (value 0.5 vs 0.25 is equal, so use `frame[1]` if needed).
5. synth: change `0.85 / peak` to `0.5 / peak`. Expect every_album_loops... to fail (peak assertion).
6. jpeg: change orientation table `6 => img.rotate_cw()` to `6 => img`. Expect a_progressive_jpeg... to fail.
7. png: change `if pa <= pb && pa <= pc` to `if pb <= pa`. Expect paeth_picks_the_nearest_neighbor to fail.
8. inflate: change `if len != !u16...` to `if false`. Expect broken_streams_are_errors to fail on the bad length case (or a_stream_past_the_cap...).
9. filters: change `clamp(0.0, 255.0)` in the brightness step to `(0.0, 254.0)`. Expect brightness_adds_light_and_clamps to fail.
10. bitmap mod: change `colour()` length check to accept 3 bytes. Expect nothing in Rust tests; add a Rust test first (planned: colour_refuses_a_wrong_length) and break it with the same change.

## Known risks to check on the first build
- Method names `get`/`set`, a static method named `decode`, and a `Result<(), JsError>` return: none is yet seen in a crate that compiled. If the class macro rejects one, rename it (e.g. `getPixel`).
- `Clip.decode` shares its name with the `decode` module (compiles by path; check).
- `#[derive(PropEnum)]` on SourceKind with `#[default]`: check that PropEnum accepts a Default derive.
- JsObject `Adjust` requires all 7 fields; a partial object throws (check the error text).
- Vec<i16> for Live.push: confirm i16 implements JsValue (no i16 impl was found by grep; if not, change the parameter to Vec<i32>).
- Symphonia 0.6.1 API is ported from the legacy code (which compiled on 0.9), so symbols may need a fix.

## Left for the first run on power
Everything in "Gates" and "Planned breaks", plus Cargo.lock regeneration, the root nsh check, the .nsh/types check (starter-media.d.ts), and the docs/evidence/tsx/media break logs.
