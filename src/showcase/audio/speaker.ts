import { AudioPlayer, Sound } from "nsh";
import type { Clip } from "starter-media";
import type { Transport } from "./transport";

export const CLIP_ASSET = "music/voice-clip.wav";
const SEEK_SLOP = 0.3;
const PIECE = 4.5;
const LEAD = 1;

export type Track = { kind: "bundled" } | { kind: "opened"; id: number; clip: Clip };

export interface Want {
  readonly playing: boolean;
  readonly cue: number;
  readonly position: number;
}

export function wantOf(t: Transport): Want {
  return { playing: t.playing, cue: t.cue, position: t.position };
}

interface Piece {
  readonly load: number;
  readonly start: number;
  readonly end: number;
  sound: Sound | null;
}

interface Load {
  readonly id: number;
  readonly bytes: Uint8Array;
}

export interface SpeakerHooks {
  follow(at: number): void;
  ended(): void;
}

function noop(): void {}

export class ClipSpeaker {
  private trackId = -1;
  private clip: Clip | null = null;
  private player: AudioPlayer | null = null;
  private off = false;
  private applied: Want = { playing: false, cue: 0, position: 0 };
  private seeking: number | null = null;
  private piece: Piece | null = null;
  private next: Piece | null = null;
  private loads = 0;
  private stops: Array<() => void> = [];
  private disposed = false;

  constructor(private readonly hooks: SpeakerHooks) {}

  prime(track: Track): void {
    this.use(track);
    if (this.clip === null && this.player === null) this.player = this.openPlayer();
  }

  use(track: Track): void {
    const id = track.kind === "bundled" ? 0 : track.id;
    if (id === this.trackId) return;
    this.dropPiece();
    this.dropNext();
    this.closePlayer();
    this.trackId = id;
    this.clip = track.kind === "opened" ? track.clip : null;
    this.off = false;
    this.applied = { playing: false, cue: 0, position: 0 };
    this.seeking = null;
  }

  apply(want: Want): void {
    if (this.clip === null) {
      this.applyPlayer(want);
      return;
    }
    const load = this.applyPieces(want);
    this.applied = want;
    if (load !== null) this.startLoad(load);
  }

  dispose(): void {
    this.disposed = true;
    for (const stop of this.stops) stop();
    this.stops = [];
    this.closePlayer();
    this.dropPiece();
    this.dropNext();
  }

  private applyPlayer(want: Want): void {
    if (this.off || (this.player === null && !want.playing)) {
      this.applied = want;
      return;
    }
    const fresh = this.player === null;
    if (fresh) this.player = this.openPlayer();
    const player = this.player;
    if (player === null) return;
    if (want.cue !== this.applied.cue || (fresh && want.position > 0)) {
      player.seek(want.position);
      this.seeking = want.position;
    }
    if (want.playing !== this.applied.playing || fresh) {
      if (want.playing) player.play().catch(noop);
      else player.pause();
    }
    this.applied = want;
  }

  private openPlayer(): AudioPlayer {
    const player = new AudioPlayer(CLIP_ASSET);
    this.stops.push(player.on("progress", (progress) => this.onProgress(progress.currentTime)));
    this.stops.push(player.on("end", () => this.hooks.ended()));
    this.stops.push(
      player.on("error", () => {
        this.off = true;
        this.closePlayer();
      }),
    );
    return player;
  }

  private closePlayer(): void {
    if (this.player !== null) this.player.dispose();
    this.player = null;
    for (const stop of this.stops) stop();
    this.stops = [];
  }

  private onProgress(at: number): void {
    if (this.seeking !== null) {
      if (Math.abs(at - this.seeking) > SEEK_SLOP) return;
      this.seeking = null;
    }
    this.hooks.follow(at);
  }

  private makePiece(start: number): { piece: Piece; load: Load } {
    const clip = this.clip;
    if (clip === null) throw new Error("a piece needs an opened clip");
    const end = Math.min(start + PIECE, clip.seconds);
    this.loads += 1;
    const piece: Piece = { load: this.loads, start, end, sound: null };
    return { piece, load: { id: this.loads, bytes: clip.wav(start, end) } };
  }

  private applyPieces(want: Want): Load | null {
    if (this.off) return null;
    if (!want.playing) {
      this.dropPiece();
      this.dropNext();
      return null;
    }
    const at = want.position;
    const jumped = want.cue !== this.applied.cue || !this.applied.playing;
    const inside = (piece: Piece): boolean => at >= piece.start && at < piece.end;
    if (jumped || this.piece === null || !inside(this.piece)) {
      this.dropPiece();
      const next = this.next;
      this.next = null;
      if (next !== null && !jumped && inside(next)) {
        if (next.sound !== null) next.sound.play();
        this.piece = next;
      } else {
        if (next !== null) this.freeSound(next);
        const made = this.makePiece(at);
        this.piece = made.piece;
        return made.load;
      }
    }
    const end = this.piece === null ? 0 : this.piece.end;
    const total = this.clip === null ? 0 : this.clip.seconds;
    if (this.next === null && end < total && at >= end - LEAD) {
      const made = this.makePiece(end);
      this.next = made.piece;
      return made.load;
    }
    return null;
  }

  private startLoad(load: Load): void {
    Sound.load(load.bytes).then(
      (sound) => this.loaded(load.id, sound),
      () => {
        this.off = true;
      },
    );
  }

  private loaded(id: number, sound: Sound): void {
    if (this.disposed) {
      sound.dispose();
      return;
    }
    if (this.piece !== null && this.piece.load === id) {
      if (this.applied.playing) sound.play();
      this.piece.sound = sound;
    } else if (this.next !== null && this.next.load === id) {
      this.next.sound = sound;
    } else {
      sound.dispose();
    }
  }

  private freeSound(piece: Piece): void {
    if (piece.sound !== null) piece.sound.dispose();
    piece.sound = null;
  }

  private dropPiece(): void {
    const piece = this.piece;
    this.piece = null;
    if (piece === null || piece.sound === null) return;
    piece.sound.stop();
    this.freeSound(piece);
  }

  private dropNext(): void {
    const next = this.next;
    this.next = null;
    if (next !== null) this.freeSound(next);
  }
}
