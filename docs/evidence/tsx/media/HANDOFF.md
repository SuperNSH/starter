# media handoff (ext/starter-media)

Owner: media. Spec: legacy/rust-ui/src/showcase/{audio,music,image_editor,canvas,multiuser,infinite_canvas}.
Crate: `ext/starter-media`, nsh-core "0.10.0" (resolves 0.10.1), `#[native_module("starter-media")]`, added with
`nsh add --path ext/starter-media` (nsh.json + nsh.lock; the one scaffold-file change allowed). Import: `from "starter-media"`.

## Done and verified

- Skeleton builds and is registered. Exports today: module `Dsp` (`magnitudes`, `bands`, `toDb`, `bandHz`) and class `Meter`
  (`new`, `feed(block, ms)`, getters `rmsDb/peakDb/heldDb/clipped`, `resetClip`). Files: src/lib.rs, src/dsp/{mod,fft,meter}.rs.
- Ported with their legacy unit tests (names kept): fft.rs (4 tests), meter.rs (3 tests). 7/7 green.
- Logs: cargo-fmt.log, cargo-clippy.log (`-D warnings`, clean), cargo-test.log, nsh-add.log (this folder). All run before the battery stop; nothing was rebuilt after it.
- UNVERIFIED gates (never run, do not take them as passed): root `nsh check`, root `nsh build` (no-warnings gate),
  any `nsh test`. Root `nsh check` writes .nsh/types/starter-media.d.ts (a --target run held the describe lock).
  The next agent runs it first and fixes any "exports items without a doc comment" warning.

## Decision table (the interface for wave-2 screen agents)

| Legacy kernel | Goes to | Interface (Rust unless marked TSX) |
|---|---|---|
| audio/dsp/fft: fft, magnitudes, bands, FLOOR_DB | Rust, `Dsp` (done) | `Dsp.magnitudes(samples)`, `Dsp.bands(mags, rate, count, low, high)`, `Dsp.bandHz(i, count, low, high)` |
| audio/dsp/meter: Meter, SILENCE_DB, to_db | Rust, `Meter` (done) | `new Meter()`, `.feed(block, ms)`, `.rmsDb .peakDb .heldDb .clipped`, `.resetClip()`; add `Dsp.SILENCE_DB` const (-60) |
| audio/dsp/pyramid: Pyramid, Summary | Rust, inside `Clip` | straight port in pyramid.rs.txt here (drop the 5 extra accessors unless used); `Summary` -> `Column` JsObject {min,max,rms,count} |
| audio/decode: symphonia decode, wav(), DecodeError | Rust, `Clip` static | `Clip.decode(name, bytes): Clip` (static, `Result<Self, JsError>`), throws Error with `code` NOT_AUDIO/NO_TRACK/CODEC/STOPPED/TOO_LONG/EMPTY (+ `detail`) so TSX picks the locale key (`audio.decode.*`); MAX_SECONDS 600 |
| audio/source: Voice, Tone, voice_clip | Rust `Synth` + `Live` internals | `Synth.voice(rate, seconds): Clip`; consts `Synth.VOICE_RATE` (8000), `Synth.VOICE_SECONDS` (6) |
| audio/live: Live (gain, meter, rolling columns, window->bands) | Rust, `Live` class | `new Live(kind: "voice"|"tone")`, `.tick(ms)`, `.setSource(kind)`, `.push(data, rate, channels)` (mic sink logic), getters `running/gainDb/columns/bands/meter` (meter is the same `Meter` instance each call), setters |
| audio/mic: sink (first channel, /32768, step-down to 16 kHz, cap 8000) | Rust, `Live.push` | data is `number[]` of PCM16 (nsh-microphone's `NativeAudioChunk.data`) |
| audio/speaker: Speaker, Track, pieces | TSX (audio screen agent) | nsh `AudioPlayer` (bundled `music/voice-clip.wav`) and `Sound.load(bytes)` with `clip.wav(from, to)` (4.5 s pieces, LEAD 1 s); logic is light |
| audio/transport, format_seconds; all view/*.rs | TSX | pure logic / Canvas |
| music/synth: album_loop (8 albums, 22.05 kHz, 8 s) | Rust `Synth` | `Synth.albumLoop(album): Clip` (silent for unknown album); unit tests incl. `the_bundled_loops_match_the_generator` reading assets/music/album-N.wav |
| music/output: Speaker, track_rate, loop_position, loop_drift, LOOP_MS | TSX | `AudioPlayer("music/album-N.wav")` looped at rate; LOOP_MS 8000 is a TSX constant |
| music/player, model, covers, state, view | TSX | light |
| image_editor/jpeg: zune-jpeg decode + EXIF orientation | Rust, `Bitmap` | `Bitmap.decodeJpeg(bytes): Bitmap` (Result<Self, JsError>, code = the legacy message) |
| image_editor/png: decode, encode (stored blocks), inflate | Rust, `Bitmap` | `Bitmap.decodePng(bytes)`, `bitmap.png(): Uint8Array`; show with `URL.createObjectURL(new Blob([png]))` -> `<img>`/`drawImage` |
| image_editor/doc: Image ops (rotate/flip/crop/fit/sample/filled) | Rust `Bitmap` methods | `Bitmap.sample(w,h)`, `.filled(w,h,rgba)`, `.rotateCw() .rotateCcw() .flipH() .flipV() .crop(x,y,w,h) .fitWithin(max)`, getters `width/height`, `.get(x,y)`, `.set(x,y,rgba)`, `.pixels(): Uint8Array` |
| image_editor/filters: Adjust, apply, apply_region, box_blur | Rust `Bitmap` | `.adjust(adj): Bitmap`, `.applyRegion(adj, x, y, w, h)`; `Adjust` JsObject {brightness, contrast, saturation, blur, grayscale, sepia, invert}; `summary()` is TSX (locale) |
| image_editor/paint: stamp, segment, rect/ellipse outline, flood_fill | Rust `Bitmap` | `.stamp(cx, cy, r, rgba)`, `.segment(...)`, `.rectOutline(...)`, `.ellipseOutline(...)`, `.floodFill(x, y, rgba, tolerance): number` |
| image_editor/history, state, stage, toolbar, panels, widgets, view | TSX | light |
| canvas/* (bezier, charts, particles 48, simulation 48 bars, node_graph, world, collab, sketch, shape_edit, svg, shader, web, media, text) | TSX | light drawing on the 0.10 `Canvas` |
| multiuser/* (model, net simulation, session, peers, wire JSON, live WebSocket client) | TSX | 0.10.1 has a global `WebSocket` (globals.d.ts:421) and `websocket.connect()` (websocket.d.ts); protocol is JSON. No Rust. tools/collab-server stays |
| infinite_canvas/* (GridIndex 512 px cells, viewport, minimap, perf) | TSX | light |

## In flight
Nothing half-edited. Cargo.toml is the verified skeleton (no symphonia/zune-jpeg yet). pyramid.rs.txt is a ready port, not in the crate.

## Remaining steps, in order
1. Root `nsh check`; confirm starter-media.d.ts and zero warnings.
2. Add deps: `symphonia = { version = "0.6.1", default-features = false, features = ["flac","id3v2","mp3","ogg","pcm","vorbis","wav"] }`, `zune-jpeg = "0.5.15"` (both in the registry cache; versions from legacy Cargo.lock).
3. dsp/pyramid.rs + clip.rs (`Clip`, `Column`) + decode.rs (port decode.rs + its 3 tests; `the_bundled_clip_is_the_voice_the_waveform_draws` reads assets/music/voice-clip.wav via CARGO_MANIFEST_DIR/../../assets).
4. source.rs + live.rs (`Live`, `SourceKind` PropEnum) with the legacy live.rs (3) and mic.rs (2) tests as Rust tests.
5. synth.rs (`Synth`: voice, albumLoop; music synth tests, fixtures under assets/music).
6. bitmap.rs + image/{jpeg,png,inflate,filters,paint}.rs; JPEG fixtures: legacy/rust-ui/tests/fixtures/photo{,-progressive}.jpg; PNG fixture assets/canvas/photo.png.
7. lib.rs: register `.module::<Dsp>().module::<Synth>().class::<Meter>().class::<Clip>().class::<Live>().class::<Bitmap>()`; add the `every_export_has_a_doc_comment` test (copy from ext/starter-native/src/lib.rs).
8. Gates per crate: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`; then root `nsh check` / `nsh build` with no warnings; update REPORT.md (this table) with the final d.ts signatures.

## Agreed with other areas
- scaffold: acknowledged the nsh.json/nsh.lock change; they write .nsh/types/starter-media.d.ts on the next root `nsh check`.
- No API promised to any screen agent yet beyond `Dsp` and `Meter` (both in the table above and stable). Wave-2 agents should code against the table and stub with `open(entry, { modules: { "starter-media": { ... } } })` headless.
- Localised strings stay in TSX (`t()`); Rust errors carry `code` (+ `detail`) only.

## Traps found
- `Vec<u8>` crosses as `Uint8Array`; `Vec<f32>` only as `number[]` (no Float32Array): keep big buffers inside class instances, pass small arrays.
- `#[module]`/`#[class]` params take values (`Vec<f32>`), never `&[f32]`; a private fn in the block is a Rust-only helper. Names must avoid JS reserved words (nsh-macros RESERVED_PARAMS).
- A class static returns `Result<Self, JsError>` fine (`#[class]` on the struct gives `Ret`); `Instance<T>` is for passing existing instances in/out (e.g. `Live.meter`).
- `#[class]` impl blocks ignore consts: numeric constants go on a `#[module]` (`pub const X: f32`).
- Headless `nsh test` cannot run Rust: kernel evidence is `cargo test`; a TSX test of the kernels needs `nsh test --target macos`.
- Doc comments on the struct document the TS class; a doc comment on the `impl` block is a compile error.
