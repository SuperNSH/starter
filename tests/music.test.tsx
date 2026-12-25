import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";
import { albumById, albums, allTracks, formatTime, trackOf, totalMinutes, type TrackId } from "../src/showcase/music/model";
import { Player, nextRepeat } from "../src/showcase/music/player";
import { loopDrift, loopPosition, source, trackRate, LOOP_MS } from "../src/showcase/music/output";
import { spec } from "../src/showcase/music/covers";
import { gridColumns } from "../src/showcase/music/library";
import { moveBy, STARTER_PLAYLIST, type Entry } from "../src/showcase/music/state";

const DESKTOP = { platform: "macos" as const, width: 1200, height: 900 };
const PHONE = { platform: "ios" as const, width: 390, height: 844 };

function app(size: typeof DESKTOP | typeof PHONE = DESKTOP, player?: "fail" | "silent"): Promise<App> {
  return open("./music_app.tsx", { ...size, clock: {}, storage: {}, host: player ? { params: { player } } : null });
}

test("the_volume_slider_keeps_its_length_as_its_number_grows", async () => {
  const opened = await app();
  const widths = new Set<number>();
  for (const value of [5, 40, 100]) {
    await opened.nativeEvent("label:Volume", "change", { value });
    await opened.waitFor(`id:music-volume >> text:${value}%`);
    widths.add(opened.layout("label:Volume")!.width);
  }
  expect(widths.size).toBe(1);
});

function playerCalls(opened: App): string[] {
  const raw = opened.storage()["music.test.player-calls"];
  return raw === undefined ? [] : (JSON.parse(raw) as string[]);
}

function expectPlayed(opened: App): void {
  const seen = playerCalls(opened);
  expect(seen.some((c) => c.startsWith("create "))).toBe(true);
  expect(seen).toContain("play");
  expect(seen).toContain("caught");
}

async function runFor(opened: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await opened.clock!.runFor(Math.min(250, left));
}

function titleAt(album: number, index: number): string {
  const id = albumById(album)!.tracks[index];
  return trackOf(id)!.title;
}

async function openHarborAndPlayIntro(opened: App): Promise<void> {
  await opened.press("label:Harbor Lights by The Low Tides");
  await opened.press("label:Play " + titleAt(1, 0));
}

test("an_album_opens_and_a_track_plays_in_the_bar", async () => {
  const opened = await app();
  await openHarborAndPlayIntro(opened);
  await opened.waitFor("id:music-bar >> text:" + titleAt(1, 0));
  await opened.waitFor("role:button[Pause]");
});

test("time_moves_on_the_clock_and_a_track_end_plays_the_next", async () => {
  const opened = await app();
  await openHarborAndPlayIntro(opened);
  await runFor(opened, 2000);
  await opened.waitFor("id:music-elapsed >> text:0:02");
  await runFor(opened, 30000);
  await opened.waitFor("id:music-bar >> text:" + titleAt(1, 1));
});

test("pause_holds_the_position", async () => {
  const opened = await app();
  await openHarborAndPlayIntro(opened);
  await runFor(opened, 1000);
  await opened.press("role:button[Pause]");
  await runFor(opened, 3000);
  await opened.waitFor("id:music-elapsed >> text:0:01");
});

test("repeat_one_replays_the_track_and_next_skips_it", async () => {
  const opened = await app();
  await openHarborAndPlayIntro(opened);
  await opened.press("label:Repeat off");
  await opened.press("label:Repeat all");
  await opened.waitFor("label:Repeat one");
  await runFor(opened, 31000);
  await opened.waitFor("id:music-bar >> text:" + titleAt(1, 0));
  await opened.press("label:Next");
  await opened.waitFor("id:music-bar >> text:" + titleAt(1, 1));
});

test("the_queue_plays_before_the_album_continues", async () => {
  const opened = await app();
  await openHarborAndPlayIntro(opened);
  await opened.press("label:Add to queue " + titleAt(1, 4));
  await opened.waitFor("id:music-queue-summary >> text:1 queued");
  await opened.press("label:Next");
  await opened.waitFor("id:music-bar >> text:" + titleAt(1, 4));
  await opened.waitFor("id:music-queue-summary >> text:Queue empty");
});

test("a_dragged_playlist_row_lands_in_its_new_place", async () => {
  const opened = await app();
  const before = opened.texts();
  const first = trackOf(102)!.title;
  const second = trackOf(305)!.title;
  expect(before.indexOf(first)).toBeLessThan(before.indexOf(second));
  await opened.drag("id:music-grip-1", { x: 0, y: 60 });
  const after = opened.texts();
  expect(after.indexOf(second)).toBeLessThan(after.indexOf(first));
});

test("playlist_rows_are_added_removed_and_played", async () => {
  const opened = await app();
  await opened.press("label:Harbor Lights by The Low Tides");
  await opened.press("label:Add to playlist " + titleAt(1, 2));
  await opened.waitFor("id:music-playlist-summary >> text:/^7 tracks/");
  await opened.press("label:Remove " + titleAt(1, 2));
  await opened.waitFor("id:music-playlist-summary >> text:/^6 tracks/");
  await opened.press("label:Play playlist");
  await opened.waitFor("role:button[Pause]");
});

test("shuffle_repeat_and_like_toggle_their_state", async () => {
  const opened = await app();
  await openHarborAndPlayIntro(opened);
  await opened.press("label:Shuffle off");
  await opened.waitFor("label:Shuffle on");
  await opened.press("label:Like");
  await opened.waitFor("label:Unlike");
  await opened.press("label:Unlike");
  await opened.waitFor("label:Like");
});

test("the_seek_and_volume_sliders_drive_the_engine", async () => {
  const opened = await app();
  await openHarborAndPlayIntro(opened);
  await opened.nativeEvent("label:Seek", "change", { value: 8 });
  await opened.waitFor("id:music-elapsed >> text:/^0:0[89]$/");
  await opened.nativeEvent("label:Volume", "change", { value: 40 });
  await opened.waitFor("id:music-volume >> text:/^[0-6]?\\d%$/");
});

test("a_phone_width_keeps_the_bar_and_leaves_volume_to_the_device", async () => {
  const opened = await app(PHONE);
  await openHarborAndPlayIntro(opened);
  await opened.waitFor("id:music-bar");
  expect(opened.count("label:Volume")).toBe(0);
  expect(opened.count("id:music-volume")).toBe(0);
});

test("a_track_plays_its_albums_loop_through_the_speaker", async () => {
  const opened = await app();
  await openHarborAndPlayIntro(opened);
  const first = opened.audio()[0];
  expect(first.command).toBe("open");
  expect(first.src.endsWith("music/album-1.wav")).toBe(true);
});

test("the_bar_follows_where_the_speaker_is", async () => {
  const opened = await app();
  await openHarborAndPlayIntro(opened);
  await runFor(opened, 5000);
  await opened.waitFor("id:music-elapsed >> text:0:05");
  await opened.endAudio();
  await runFor(opened, 10);
  expect(opened.count("id:music-elapsed >> text:0:08")).toBe(1);
});

test("one_album_failing_leaves_the_next_audible", async () => {
  const opened = await app(DESKTOP, "fail");
  await openHarborAndPlayIntro(opened);
  await opened.press("label:Next");
  await opened.press("label:Play playlist");
  await opened.waitFor("role:button[Pause]");
  expectPlayed(opened);
});

test("without_sound_the_clock_still_plays_the_album", async () => {
  const opened = await app(DESKTOP, "silent");
  await openHarborAndPlayIntro(opened);
  await runFor(opened, 2000);
  await opened.waitFor("id:music-elapsed >> text:0:02");
  expectPlayed(opened);
});

test("the_catalog_is_stable_and_ids_are_unique", () => {
  expect(albums().length).toBe(8);
  const ids = allTracks().map((track) => track.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(albumById(1)!.title).toBe("Harbor Lights");
});

test("durations_are_in_range", () => {
  for (const track of allTracks()) {
    expect(track.durationMs).toBeGreaterThanOrEqual(30000);
    expect(track.durationMs).toBeLessThanOrEqual(290000);
  }
});

test("times_format_as_minutes_and_seconds", () => {
  expect(formatTime(0)).toBe("0:00");
  expect(formatTime(65000)).toBe("1:05");
  expect(totalMinutes([101])).toMatch(/min$/);
});

test("an_entry_moves_and_clamps_at_the_ends", () => {
  const list: Entry[] = [{ id: 1, track: 101 }, { id: 2, track: 102 }, { id: 3, track: 103 }];
  expect(moveBy(list, 1, 1).map((entry) => entry.id)).toEqual([2, 1, 3]);
  expect(moveBy(list, 3, 5).map((entry) => entry.id)).toEqual([1, 2, 3]);
  expect(moveBy(list, 1, -1)).toBe(list);
});

const PLAY_ALBUM_ONE: TrackId[] = albumById(1)!.tracks.slice();

test("a_track_end_advances_to_the_next_in_order", () => {
  const p = new Player();
  p.playContext("Harbor Lights", PLAY_ALBUM_ONE, 0);
  p.tick(p.durationMs());
  expect(p.current()).toBe(PLAY_ALBUM_ONE[1]);
});

test("the_last_track_ends_the_context_with_repeat_off", () => {
  const p = new Player();
  p.playContext("Harbor Lights", PLAY_ALBUM_ONE, PLAY_ALBUM_ONE.length - 1);
  p.tick(p.durationMs());
  expect(p.status).toBe("stopped");
});

test("play_after_the_end_takes_the_queue_then_starts_over", () => {
  const p = new Player();
  p.playContext("Harbor Lights", PLAY_ALBUM_ONE, PLAY_ALBUM_ONE.length - 1);
  p.tick(p.durationMs());
  p.addToQueue(PLAY_ALBUM_ONE[0]);
  p.toggle();
  expect(p.current()).toBe(PLAY_ALBUM_ONE[0]);
  expect(p.queue.length).toBe(0);
});

test("repeat_all_wraps_and_repeat_one_replays", () => {
  const p = new Player();
  p.playContext("Harbor Lights", PLAY_ALBUM_ONE, PLAY_ALBUM_ONE.length - 1);
  p.cycleRepeat();
  p.tick(p.durationMs());
  expect(p.current()).toBe(PLAY_ALBUM_ONE[0]);
  expect(nextRepeat("one")).toBe("off");
  p.cycleRepeat();
  p.tick(p.durationMs());
  expect(p.positionMs).toBe(0);
  expect(p.current()).toBe(PLAY_ALBUM_ONE[0]);
});

test("the_queue_plays_before_the_context_resumes", () => {
  const p = new Player();
  p.playContext("Harbor Lights", PLAY_ALBUM_ONE, 0);
  p.addToQueue(PLAY_ALBUM_ONE[5]);
  p.next();
  expect(p.current()).toBe(PLAY_ALBUM_ONE[5]);
  p.next();
  expect(p.current()).toBe(PLAY_ALBUM_ONE[1]);
});

test("shuffle_keeps_the_current_track_and_covers_every_track", () => {
  const p = new Player();
  p.playContext("Harbor Lights", PLAY_ALBUM_ONE, 2);
  p.setShuffle(true);
  expect(p.current()).toBe(PLAY_ALBUM_ONE[2]);
  const seen = new Set<TrackId>();
  for (let i = 0; i < PLAY_ALBUM_ONE.length; i++) {
    seen.add(p.current()!);
    p.next();
  }
  expect(seen.size).toBe(PLAY_ALBUM_ONE.length);
});

test("shuffle_is_deterministic", () => {
  const a = new Player();
  const b = new Player();
  for (const p of [a, b]) {
    p.playContext("Harbor Lights", PLAY_ALBUM_ONE, 0);
    p.setShuffle(true);
  }
  expect(a.upcoming(6)).toEqual(b.upcoming(6));
});

test("previous_restarts_late_and_steps_back_early", () => {
  const p = new Player();
  p.playContext("Harbor Lights", PLAY_ALBUM_ONE, 3);
  p.tick(5000);
  p.previous();
  expect(p.current()).toBe(PLAY_ALBUM_ONE[3]);
  expect(p.positionMs).toBe(0);
  p.previous();
  expect(p.current()).toBe(PLAY_ALBUM_ONE[2]);
});

test("pause_holds_time_and_seek_clamps", () => {
  const p = new Player();
  p.playContext("Harbor Lights", PLAY_ALBUM_ONE, 0);
  p.tick(4000);
  expect(p.positionMs).toBe(4000);
  p.seek(1e9);
  expect(p.positionMs).toBe(p.durationMs());
});

test("jumps_count_cues_and_time_and_corrections_do_not", () => {
  const p = new Player();
  p.playContext("Harbor Lights", PLAY_ALBUM_ONE, 0);
  const cue = p.cue;
  p.next();
  expect(p.cue).toBeGreaterThan(cue);
  const mark = p.cue;
  p.tick(1000);
  p.correct(-200);
  expect(p.cue).toBe(mark);
});

test("play_with_nothing_current_starts_the_queue", () => {
  const p = new Player();
  p.addToQueue(PLAY_ALBUM_ONE[4]);
  p.toggle();
  expect(p.current()).toBe(PLAY_ALBUM_ONE[4]);
  expect(p.playing()).toBe(true);
});

test("tracks_play_their_album_at_their_own_rate", () => {
  expect(source(3)).toBe("music/album-3.wav");
  expect(trackRate(trackOf(101)!.id)).toBe(1.0);
  expect(trackRate(PLAY_ALBUM_ONE[1])).toBe(0.9);
});

test("a_track_position_maps_onto_its_loop_at_its_rate", () => {
  expect(loopPosition(1000, 1.0)).toBe(1000);
  expect(loopPosition(LOOP_MS + 500, 1.0)).toBe(500);
  expect(loopPosition(1000, 0.9)).toBe(900);
});

test("drift_takes_the_short_way_round_the_loop", () => {
  expect(loopDrift(7900, 100)).toBe(-200);
  expect(loopDrift(120, 100)).toBe(20);
});

test("a_cover_is_stable_per_id", () => {
  expect(spec(3)).toEqual(spec(3));
});

test("the_library_gets_varied_covers", () => {
  const motifs = new Set(albums().map((album) => spec(album.id).motif));
  expect(motifs.size).toBeGreaterThan(1);
});

test("the_grid_fits_columns_to_the_width", () => {
  const [columns, tile] = gridColumns(900);
  expect(columns).toBeGreaterThanOrEqual(2);
  expect(tile * columns + 16 * (columns - 1)).toBeLessThanOrEqual(900 + 0.5);
});

test("the_tiles_are_whole_points_and_leave_no_tile_to_wrap", () => {
  for (const width of [538.67, 723, 747]) {
    const [columns, tile] = gridColumns(width);
    expect(Number.isInteger(tile)).toBe(true);
    expect(tile * columns + 16 * (columns - 1)).toBeLessThan(width);
  }
});

const SHELL_SIZES = [
  { platform: "ios" as const, width: 390, height: 844 },
  { platform: "macos" as const, width: 1200, height: 800 },
  { platform: "ios" as const, width: 390, height: 520 },
  { platform: "macos" as const, width: 1200, height: 440 },
];
const SUMMARY = "text:Browse albums, build a playlist and queue up tracks.";
const QUEUE_HINT = "text:Use Play next or Add to queue on a track.";

for (const size of SHELL_SIZES) {
  const phone = size.platform === "ios";
  test(`the_music_page_scrolls_under_the_header_and_the_bar_clears_the_tab_bar_on_${phone ? "phone" : "desktop"}_${size.height}`, async () => {
    const opened = await open("..", { clock: { time: 0 }, ...size });
    await opened.press(phone ? "id:page-music" : "id:nav-music");
    await opened.waitFor("id:music-bar");
    await runFor(opened, 500);
    const header = opened.layout("id:page-header");
    const intro = opened.layout(SUMMARY);
    expect(intro).not.toBeNull();
    expect(intro!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
    const tabs = opened.layout("id:shell-tabbar");
    const floor = tabs === null ? size.height : tabs.y;
    const dock = opened.layout("id:music-dock");
    expect(dock).not.toBeNull();
    expect(dock!.y + dock!.height).toBeLessThanOrEqual(floor);
    await opened.scroll("id:page-scroll", 6000).catch(() => undefined);
    await runFor(opened, 500);
    const hint = opened.layout(QUEUE_HINT);
    expect(hint).not.toBeNull();
    expect(hint!.y + hint!.height).toBeLessThanOrEqual(opened.layout("id:music-dock")!.y);
  });
}

test("the_first_cover_sits_on_the_page_margin", async () => {
  const opened = await app();
  await opened.waitFor("id:music-grid");
  const grid = opened.layout("id:music-grid");
  const cover = opened.layout("label:Cover of Harbor Lights");
  expect(grid).not.toBeNull();
  expect(cover).not.toBeNull();
  expect(Math.abs(cover!.x - grid!.x)).toBeLessThanOrEqual(0.5);
});

test("the_move_buttons_are_disabled_at_the_ends_of_the_playlist", async () => {
  const opened = await app();
  const first = trackOf(STARTER_PLAYLIST[0])!.title;
  const last = trackOf(STARTER_PLAYLIST[STARTER_PLAYLIST.length - 1])!.title;
  await opened.waitFor("label:Move up " + first);
  expect(opened.enabled("label:Move up " + first)).toBe(false);
  expect(opened.enabled("label:Move down " + first)).toBe(true);
  expect(opened.enabled("label:Move up " + last)).toBe(true);
  expect(opened.enabled("label:Move down " + last)).toBe(false);
});
