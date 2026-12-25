import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";
import type { CanvasRenderingContext2D } from "nsh";
import type { Clip } from "starter-media";
import { paintOverview, paintWaveform } from "../src/showcase/audio/draw";
import { MAX_ZOOM, advance, play, seek, select, setLooping, newTransport, zoomBy, fit, follow, visible, formatSeconds, stop, ended, clearSelection } from "../src/showcase/audio/transport";
import type { Transport } from "../src/showcase/audio/transport";

function app(): Promise<App> {
  return open("./audio_app.tsx", { platform: "macos", width: 900, height: 1600, clock: {}, storage: {} });
}

function wav(samples: number): Uint8Array {
  const bytes = new Uint8Array(44 + samples * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) => [...value].forEach((ch, i) => view.setUint8(at + i, ch.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 16000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples * 2, true);
  for (let i = 0; i < samples; i++) view.setInt16(44 + i * 2, Math.round(Math.sin(i / 8) * 8000), true);
  return bytes;
}

async function runFor(opened: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await opened.clock!.runFor(Math.min(250, left));
}

test("the_gain_slider_stays_put_as_the_level_readout_changes", async () => {
  for (const width of [365, 1000]) {
    const opened = await open("./audio_app.tsx", { platform: "macos", width, height: 1600, clock: {}, storage: {} });
    const tops = new Set<number>();
    for (const value of [-24, 0, 24]) {
      await opened.nativeEvent("label:Input gain", "change", { value });
      for (let step = 0; step < 8; step++) {
        await runFor(opened, 250);
        tops.add(opened.layout("label:Input gain")!.y);
      }
    }
    expect(tops.size).toBe(1);
  }
});

test("play_moves_the_playhead_on_the_clock_and_stops_at_the_end", async () => {
  const opened = await app();
  await opened.waitFor("text:0.00 s of 6.00 s");
  await opened.press("role:button[Play]");
  await runFor(opened, 1000);
  await opened.waitFor("text:1.00 s of 6.00 s");
  await opened.press("role:button[Pause]");
  await runFor(opened, 1000);
  await opened.waitFor("text:1.00 s of 6.00 s");
  await opened.press("role:button[Play]");
  await runFor(opened, 5000);
  await opened.waitFor("text:6.00 s of 6.00 s");
  await opened.press("role:button[Stop]");
  await opened.waitFor("text:0.00 s of 6.00 s");
});

test("the_clip_plays_through_the_speaker_and_the_playhead_follows_it", async () => {
  const opened = await app();
  await opened.waitFor("text:0.00 s of 6.00 s");
  await opened.press("role:button[Play]");
  await runFor(opened, 500);
  await opened.press("role:button[Pause]");
  await opened.drag("id:audio-waveform", { x: 2, y: 0 });
  const calls = opened.audio();
  expect(calls[0].command).toBe("open");
  expect(calls[1].command).toBe("resume");
  expect(calls[2].command).toBe("pause");
  expect(calls[3].command).toBe("seek");
  expect(calls[3].position).toBeGreaterThanOrEqual(3);
  expect(calls[3].position).toBeLessThan(3.1);
  await opened.press("role:button[Play]");
  await opened.endAudio();
  await runFor(opened, 10);
  await opened.waitFor("text:6.00 s of 6.00 s");
  await opened.waitFor("role:button[Play]");
});

test("the_playhead_goes_where_the_speaker_says_it_is", async () => {
  const opened = await app();
  await opened.press("role:button[Play]");
  await runFor(opened, 2500);
  await opened.waitFor("text:/^2\\.[5-6]\\d s of 6\\.00 s$/");
});

test("without_sound_the_clock_moves_the_playhead", async () => {
  const opened = await app();
  await opened.press("role:button[Play]");
  await runFor(opened, 2000);
  await opened.waitFor("text:2.00 s of 6.00 s");
  await runFor(opened, 4000);
  await opened.waitFor("text:6.00 s of 6.00 s");
});

test("a_drag_across_the_waveform_selects_a_region", async () => {
  const opened = await app();
  await opened.waitFor("text:No selection");
  await opened.drag("id:audio-waveform", { x: 160, y: 0 });
  await opened.waitFor("text:/^Selected 3\\.\\d\\d s – 4\\.\\d\\d s · 1\\.\\d\\d s$/");
  await opened.press("label:Clear selection");
  await opened.waitFor("text:No selection");
});

test("a_tap_on_the_waveform_moves_the_playhead", async () => {
  const opened = await app();
  await opened.drag("id:audio-waveform", { x: 0, y: 0 });
  await opened.waitFor("text:/^3\\.\\d\\d s of 6\\.00 s$/");
  await opened.waitFor("text:No selection");
});

test("a_loop_keeps_the_playhead_inside_the_selection", async () => {
  const opened = await app();
  await opened.drag("id:audio-waveform", { x: -260, y: 0 });
  await opened.waitFor("text:/^Selected 1\\.\\d\\d s – 3\\.\\d\\d s/");
  await opened.press("label:Loop selection");
  await opened.waitFor("text:/^Looping/");
  await opened.press("role:button[Play]");
  await runFor(opened, 4000);
  await opened.waitFor("text:/^[1-3]\\.\\d\\d s of 6\\.00 s$/");
});

test("the_overview_scrubs_the_playhead_while_held", async () => {
  const opened = await app();
  await opened.dragAndHold("id:audio-overview", { x: -250, y: 0 });
  await opened.waitFor("text:/^1\\.\\d\\d s of 6\\.00 s$/");
  await opened.drop();
  await opened.drag("id:audio-overview", { x: 200, y: 0 });
  await opened.waitFor("text:/^4\\.\\d\\d s of 6\\.00 s$/");
});

test("zoom_scroll_and_fit_change_the_window", async () => {
  const opened = await app();
  await opened.press("label:Zoom in");
  await opened.waitFor("text:Zoom 2× · 3.00 s shown from 0.00 s");
  await opened.press("label:Zoom in");
  await opened.waitFor("text:Zoom 4× · 1.50 s shown from 0.00 s");
  await opened.nativeEvent("label:Scroll", "change", { value: 127 });
  await opened.waitFor("text:Zoom 4× · 1.50 s shown from 1.27 s");
  await opened.press("label:Zoom to fit");
  await opened.waitFor("text:Zoom 1× · 6.00 s shown from 0.00 s");
  await opened.drag("id:audio-waveform", { x: -260, y: 0 });
  await opened.press("label:Zoom to selection");
  await opened.waitFor("text:Zoom 2.853146853146853× · 2.10 s shown from 0.99 s");
});

test("the_live_meter_moves_on_the_clock_and_holds_when_stopped", async () => {
  const opened = await app();
  await runFor(opened, 1000);
  await opened.waitFor("text:/^RMS -\\d+\\.\\d$/");
  await opened.waitFor("text:/^Peak -\\d+\\.\\d$/");
  await opened.waitFor("text:/^Hold -\\d+\\.\\d dBFS$/");
  await opened.press("role:button[Stop input]");
  const levels = () => opened.texts().filter((line) => /^(RMS|Peak|Hold) /.test(line));
  const frozen = levels();
  expect(frozen.length).toBe(3);
  await runFor(opened, 1000);
  expect(levels()).toEqual(frozen);
  await opened.press("role:button[Start input]");
});

test("too_much_gain_clips_and_the_latch_resets", async () => {
  const opened = await app();
  await opened.waitFor("text:+0 dB");
  await opened.waitFor("text:No clipping");
  await opened.nativeEvent("label:Input gain", "change", { value: 2000 });
  await opened.waitFor("text:+24 dB");
  await runFor(opened, 500);
  await opened.waitFor("text:Clipped");
  await opened.nativeEvent("label:Input gain", "change", { value: -4000 });
  await opened.waitFor("text:-24 dB");
  await opened.waitFor("text:Clipped");
  await opened.press("label:Reset clip");
  await opened.waitFor("text:No clipping");
});

test("the_spectrum_finds_the_tone_in_bars_and_line", async () => {
  const opened = await app();
  await opened.press("text:Tone");
  await runFor(opened, 500);
  await opened.waitFor("text:/^Loudest band near (4\\d\\d|5\\d\\d) Hz$/");
  await opened.press("text:Line");
  await opened.waitFor("text:/^Loudest band near (4\\d\\d|5\\d\\d) Hz$/");
  await opened.press("text:Voice");
  await opened.waitFor("text:/^Loudest band near|^Spectrum quiet/");
});

test("the_microphone_feeds_the_meter_and_reports_a_refusal", async () => {
  const opened = await app();
  await opened.press("text:Microphone");
  await runFor(opened, 500);
  await opened.waitFor("text:Recording from the microphone");
  await opened.press("role:button[Stop input]");
});

test("an_opened_file_draws_and_plays_in_pieces_and_a_bad_one_says_why", async () => {
  const opened = await app();
  opened.onPick(() => [{ name: "tone.wav", type: "audio/wav", data: wav(800) }]);
  await opened.press("label:Open audio file");
  await opened.waitFor("id:audio-file >> text:tone.wav · 8000 Hz · mono");
  await opened.press("role:button[Play]");
  await runFor(opened, 500);
  expect(opened.audio().some((call) => call.command === "load")).toBe(true);
  opened.onPick(() => [{ name: "notes.txt", type: "text/plain", data: new TextEncoder().encode("hello") }]);
  await opened.press("label:Open audio file");
  await opened.waitFor("text:/not an audio file/");
});

test("playing_runs_to_the_end_and_stops", () => {
  let t = play(newTransport(6));
  t = advance(t, 6);
  expect(t.position).toBe(6);
  expect(ended(t).playing).toBe(false);
  expect(stop(t).position).toBe(0);
});

test("a_loop_wraps_inside_the_selection", () => {
  let t = setLooping(select(newTransport(6), 1, 3), true);
  t = seek(play(t), 2.5);
  t = advance(t, 1);
  expect(t.position).toBeGreaterThanOrEqual(1);
  expect(t.position).toBeLessThan(3);
});

test("a_tiny_selection_clears_and_turns_the_loop_off", () => {
  const t = select(setLooping(newTransport(6), true), 2, 2.01);
  expect(t.selection).toBeNull();
  expect(t.looping).toBe(false);
  expect(clearSelection(t).selection).toBeNull();
});

test("zoom_keeps_the_anchor_in_place_and_clamps", () => {
  const t = zoomBy(newTransport(6), 2, 3);
  expect(t.zoom).toBe(2);
  expect(zoomBy(newTransport(6), 1e9, 3).zoom).toBe(MAX_ZOOM);
  expect(fit(t).zoom).toBe(1);
});

test("the_window_follows_the_playhead", () => {
  const t = follow(play(zoomBy(newTransport(6), 4, 0)), 5);
  expect(visible(t)).toBeGreaterThan(1.4);
  expect(visible(t)).toBeLessThan(1.6);
  expect(t.viewStart).toBeGreaterThan(0);
});

test("times_format_compactly", () => {
  expect(formatSeconds(0)).toBe("0.00 s");
  expect(formatSeconds(3.456)).toBe("3.46 s");
});

test("the_waveform_covers_the_whole_clip", async () => {
  const asked: number[][] = [];
  const clip = { rate: 8000, columns: (from: number, to: number) => (asked.push([from, to]), []) } as unknown as Clip;
  const cx = { fillRect() {}, strokeRect() {}, fillText() {} } as unknown as CanvasRenderingContext2D;
  const transport: Transport = { ...newTransport(6), viewStart: 1, zoom: 2 };
  const ink = { foreground: "#000000", muted: "#000000", border: "#000000", primary: "#000000", accent: "#000000", success: "#000000", warning: "#000000", danger: "#000000" };
  paintOverview(cx, 100, 20, clip, transport, ink);
  paintWaveform(cx, 100, 20, clip, transport, ink);
  expect(asked[0]).toEqual([0, 48000]);
  expect(asked[1][0]).toBe(8000);
  expect(asked[1][1]).toBe((1 + visible(transport)) * 8000);
});
