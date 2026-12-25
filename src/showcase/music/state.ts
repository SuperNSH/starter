import { AudioPlayer, signal, type Signal } from "nsh";
import { Player } from "./player";
import type { AlbumId, TrackId } from "./model";
import { albumById } from "./model";

export interface PlayerOptions {
  readonly volume: number;
  readonly rate: number;
  readonly loop: boolean;
}

export type MakePlayer = (src: string, options: PlayerOptions) => AudioPlayer;

let makePlayer: MakePlayer = (src, options) => new AudioPlayer(src, options);

export function setPlayerFactory(make: MakePlayer): void {
  makePlayer = make;
}

export function openPlayer(src: string, options: PlayerOptions): AudioPlayer {
  return makePlayer(src, options);
}

export interface Entry {
  readonly id: number;
  readonly track: TrackId;
}

export const STARTER_PLAYLIST: readonly TrackId[] = [102, 305, 203, 704, 506, 403];

export function moveBy(list: readonly Entry[], id: number, steps: number): Entry[] {
  const from = list.findIndex((entry) => entry.id === id);
  if (from < 0) return list as Entry[];
  const to = Math.min(Math.max(from + steps, 0), list.length - 1);
  if (to === from) return list as Entry[];
  const next = list.slice();
  const [entry] = next.splice(from, 1);
  next.splice(to, 0, entry);
  return next;
}

export interface MusicState {
  readonly player: Signal<Player>;
  readonly playlist: Signal<Entry[]>;
  readonly openAlbum: Signal<AlbumId | null>;
  act(f: (p: Player) => void): void;
  playAlbum(album: AlbumId, start: number): void;
  playPlaylist(start: number): void;
  addToPlaylist(track: TrackId): void;
  removeFromPlaylist(id: number): void;
  moveEntry(id: number, steps: number): void;
  current(): TrackId | null;
  canPlay(): boolean;
  playOrPause(): void;
}

export function createMusic(): MusicState {
  const player = signal(new Player(), { equals: false });
  const playlist = signal<Entry[]>(STARTER_PLAYLIST.map((track, i) => ({ id: i + 1, track })));
  const openAlbum = signal<AlbumId | null>(null);
  let nextEntry = STARTER_PLAYLIST.length + 1;
  const act = (f: (p: Player) => void): void => {
    const p = player();
    f(p);
    player.set(p);
  };
  const playPlaylist = (start: number): void => {
    const tracks = playlist().map((entry) => entry.track);
    act((p) => p.playContext("Playlist", tracks, start));
  };
  const loaded = (): boolean => player().current() !== null || player().queue.length > 0;
  return {
    player,
    playlist,
    openAlbum,
    act,
    playAlbum(album, start) {
      const found = albumById(album);
      if (found === undefined) return;
      const tracks = found.tracks.slice();
      act((p) => p.playContext(found.title, tracks, start));
    },
    playPlaylist,
    addToPlaylist(track) {
      const id = nextEntry;
      nextEntry += 1;
      playlist.update((list) => [...list, { id, track }]);
    },
    removeFromPlaylist(id) {
      playlist.update((list) => list.filter((entry) => entry.id !== id));
    },
    moveEntry(id, steps) {
      playlist.update((list) => moveBy(list, id, steps));
    },
    current() {
      return player().current();
    },
    canPlay() {
      return loaded() || playlist().length > 0;
    },
    playOrPause() {
      if (loaded()) act((p) => p.toggle());
      else playPlaylist(0);
    },
  };
}
