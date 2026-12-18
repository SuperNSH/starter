import { cleanup, computed, effect, untracked, type AudioPlayer, type Signal } from "nsh";
import { Player } from "./player";
import { albumOf, trackOf, type TrackId } from "./model";
import { openPlayer } from "./state";

export const LOOP_MS = 8000;
const TRACK_RATES = [1.0, 0.9, 1.1, 0.95, 1.05, 0.85, 1.15, 0.92];
const TOLERANCE_MS = 300;

export function source(album: number): string {
  return "music/album-" + album + ".wav";
}

export function trackRate(id: TrackId): number {
  const track = trackOf(id);
  const number = track === undefined ? 1 : track.number;
  return TRACK_RATES[(number - 1) % TRACK_RATES.length];
}

export function loopPosition(ms: number, rate: number): number {
  return Math.round(ms * rate) % LOOP_MS;
}

export function loopDrift(heard: number, expected: number): number {
  const d = heard - expected;
  const wrapped = ((d + LOOP_MS / 2) % LOOP_MS + LOOP_MS) % LOOP_MS;
  return wrapped - LOOP_MS / 2;
}

export function correctDrift(p: Player, heard: number): void {
  const track = p.current();
  if (track === null) return;
  const rate = trackRate(track);
  const drift = loopDrift(heard, loopPosition(p.positionMs, rate));
  if (Math.abs(drift) > TOLERANCE_MS) p.correct(Math.trunc(drift / rate));
}

interface Want {
  readonly track: TrackId | null;
  readonly playing: boolean;
  readonly volume: number;
  readonly cue: number;
  readonly positionMs: number;
}

const NOTHING: Want = { track: null, playing: false, volume: 0, cue: 0, positionMs: 0 };

function wantOf(p: Player): Want {
  return { track: p.current(), playing: p.playing(), volume: p.volume, cue: p.cue, positionMs: p.positionMs };
}

export class MusicSpeaker {
  private player: AudioPlayer | null = null;
  private off = false;
  private failed: number | null = null;
  private album: number | null = null;
  private applied: Want = NOTHING;
  private seeking: number | null = null;
  private heard = false;
  private stops: Array<() => void> = [];

  constructor(private readonly drift: (heardMs: number) => void) {}

  apply(want: Want): void {
    if (this.off) return;
    if (want.track === null) {
      if (this.player !== null && this.applied.playing) this.player.pause();
      this.applied = want;
      return;
    }
    const album = albumOf(want.track);
    const rate = trackRate(want.track);
    const fresh = this.album !== album || this.player === null;
    if (fresh && this.failed === album) {
      this.applied = want;
      return;
    }
    if (fresh && !want.playing) {
      this.close();
      this.applied = want;
      return;
    }
    if (fresh) {
      this.close();
      this.player = this.open(album, want.volume, rate);
      this.album = album;
    }
    const p = this.player;
    if (p === null) return;
    p.volume = want.volume;
    p.rate = rate;
    if (want.cue !== this.applied.cue || want.track !== this.applied.track || fresh) {
      const at = loopPosition(want.positionMs, rate);
      if (!(fresh && at === 0)) {
        p.seek(at / 1000);
        this.seeking = at;
      }
    }
    if (want.playing !== this.applied.playing || fresh) {
      if (want.playing) {
        this.heard = false;
        p.play().catch(() => undefined);
      } else {
        p.pause();
      }
    }
    this.applied = want;
  }

  dispose(): void {
    this.close();
  }

  private open(album: number, volume: number, rate: number): AudioPlayer {
    const p = openPlayer(source(album), { volume, rate, loop: true });
    this.stops.push(
      p.on("progress", (progress) => {
        const at = Math.round(progress.currentTime * 1000);
        if (this.seeking !== null) {
          if (Math.abs(loopDrift(at, this.seeking)) > TOLERANCE_MS) return;
          this.seeking = null;
        }
        this.heard = true;
        this.drift(at);
      }),
    );
    this.stops.push(
      p.on("error", (error) => {
        if (error.code === "unavailable") this.off = true;
        else this.failed = this.album;
        this.close();
      }),
    );
    return p;
  }

  private close(): void {
    if (this.player !== null) this.player.dispose();
    this.player = null;
    this.album = null;
    for (const stop of this.stops) stop();
    this.stops = [];
  }
}

export function attachMusicSpeaker(player: Signal<Player>, correct: (heardMs: number) => void): void {
  const speaker = new MusicSpeaker(correct);
  const control = computed(() => {
    const p = player();
    return `${p.current()}|${p.playing()}|${p.volume}|${p.cue}`;
  });
  effect(() => {
    control();
    speaker.apply(untracked(() => wantOf(player())));
  });
  cleanup(() => speaker.dispose());
}
