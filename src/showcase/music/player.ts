import { durationOf, type TrackId } from "./model";

const RESTART_AFTER_MS = 3000;

export type Status = "stopped" | "playing" | "paused";
export type Repeat = "off" | "all" | "one";

export function nextRepeat(repeat: Repeat): Repeat {
  if (repeat === "off") return "all";
  if (repeat === "all") return "one";
  return "off";
}

export function repeatName(repeat: Repeat): string {
  if (repeat === "off") return "Repeat off";
  if (repeat === "all") return "Repeat all";
  return "Repeat one";
}

export interface Queued {
  readonly id: number;
  readonly track: TrackId;
}

export class Player {
  private context: TrackId[] = [];
  contextName = "";
  private order: number[] = [];
  private at = 0;
  private fromQueue: TrackId | null = null;
  queue: Queued[] = [];
  private nextQueued = 1;
  status: Status = "stopped";
  positionMs = 0;
  cue = 0;
  repeat: Repeat = "off";
  shuffle = false;
  private shuffles = 0;
  volume = 0.8;
  liked = new Set<TrackId>();

  current(): TrackId | null {
    if (this.fromQueue !== null) return this.fromQueue;
    const index = this.order[this.at];
    return index === undefined ? null : this.context[index];
  }

  durationMs(): number {
    const track = this.current();
    return track === null ? 0 : durationOf(track);
  }

  playing(): boolean {
    return this.status === "playing";
  }

  playContext(name: string, tracks: TrackId[], start: number): void {
    if (start >= tracks.length) return;
    this.context = tracks;
    this.contextName = name;
    this.fromQueue = null;
    this.order = tracks.map((_, i) => i);
    this.at = start;
    if (this.shuffle) this.reshuffle();
    this.jumpTo(0);
    this.status = "playing";
  }

  private jumpTo(ms: number): void {
    this.positionMs = ms;
    this.cue = (this.cue + 1) % 4294967296;
  }

  toggle(): void {
    if (this.status === "playing") {
      this.status = "paused";
    } else if (this.status === "stopped" && this.current() !== null) {
      this.jumpTo(0);
      if (this.queue.length === 0) {
        this.at = 0;
      } else {
        this.fromQueue = this.queue.shift()?.track ?? null;
      }
      this.status = "playing";
    } else if (this.current() !== null) {
      this.status = "playing";
    } else if (this.queue.length > 0) {
      this.fromQueue = this.queue.shift()?.track ?? null;
      this.jumpTo(0);
      this.status = "playing";
    }
  }

  tick(ms: number): void {
    if (this.status !== "playing") return;
    this.positionMs += ms;
    if (this.positionMs >= this.durationMs()) {
      if (this.repeat === "one") this.jumpTo(0);
      else this.advance();
    }
  }

  next(): void {
    if (this.current() !== null) this.advance();
  }

  private advance(): void {
    this.jumpTo(0);
    if (this.queue.length > 0) {
      this.fromQueue = this.queue.shift()?.track ?? null;
      return;
    }
    this.fromQueue = null;
    if (this.at + 1 < this.order.length) {
      this.at += 1;
    } else if (this.repeat === "all" && this.order.length > 0) {
      this.at = 0;
    } else {
      this.status = "stopped";
    }
  }

  previous(): void {
    const restart = this.positionMs > RESTART_AFTER_MS;
    this.jumpTo(0);
    if (restart) return;
    if (this.fromQueue !== null) {
      this.fromQueue = null;
      return;
    }
    if (this.at > 0) {
      this.at -= 1;
    } else if (this.repeat === "all" && this.order.length > 0) {
      this.at = this.order.length - 1;
    }
  }

  seek(ms: number): void {
    if (this.current() !== null) this.jumpTo(Math.min(ms, this.durationMs()));
  }

  correct(deltaMs: number): void {
    if (!this.playing()) return;
    this.positionMs = Math.min(Math.max(this.positionMs + deltaMs, 0), this.durationMs());
  }

  setShuffle(on: boolean): void {
    if (on === this.shuffle) return;
    this.shuffle = on;
    if (on) {
      this.reshuffle();
      return;
    }
    const index = this.order[this.at];
    if (index !== undefined) {
      this.order = this.context.map((_, i) => i);
      this.at = index;
    }
  }

  private reshuffle(): void {
    const current = this.order[this.at];
    if (current === undefined) return;
    this.shuffles += 1;
    const rest = this.context.map((_, i) => i).filter((i) => i !== current);
    let seed = (Math.imul(this.shuffles, 2654435761) ^ this.context.length) >>> 0;
    for (let i = rest.length - 1; i >= 1; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = ((seed >>> 8) % (i + 1));
      const swap = rest[i];
      rest[i] = rest[j];
      rest[j] = swap;
    }
    this.order = [current, ...rest];
    this.at = 0;
  }

  cycleRepeat(): void {
    this.repeat = nextRepeat(this.repeat);
  }

  addToQueue(track: TrackId): void {
    const id = this.nextQueued;
    this.nextQueued += 1;
    this.queue.push({ id, track });
  }

  playNext(track: TrackId): void {
    const id = this.nextQueued;
    this.nextQueued += 1;
    this.queue.unshift({ id, track });
  }

  removeQueued(id: number): void {
    this.queue = this.queue.filter((q) => q.id !== id);
  }

  clearQueue(): void {
    this.queue = [];
  }

  upcoming(limit: number): TrackId[] {
    const out = this.order.slice(this.at + 1).map((i) => this.context[i]);
    if (this.repeat === "all") {
      for (const i of this.order.slice(0, this.at + 1)) out.push(this.context[i]);
    }
    return out.slice(0, limit);
  }

  toggleLike(track: TrackId): void {
    if (this.liked.has(track)) this.liked.delete(track);
    else this.liked.add(track);
  }

  setVolume(volume: number): void {
    this.volume = Math.min(Math.max(volume, 0), 1);
  }
}
