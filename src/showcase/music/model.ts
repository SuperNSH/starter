export type TrackId = number;
export type AlbumId = number;

export interface Track {
  readonly id: TrackId;
  readonly album: AlbumId;
  readonly number: number;
  readonly title: string;
  readonly durationMs: number;
}

export interface Album {
  readonly id: AlbumId;
  readonly title: string;
  readonly artist: string;
  readonly year: number;
  readonly genre: string;
  readonly tracks: readonly TrackId[];
}

const ALBUMS: ReadonlyArray<readonly [string, string, number, string, number]> = [
  ["Harbor Lights", "The Low Tides", 2019, "Indie", 7],
  ["Paper Satellites", "Mira Vance", 2021, "Electronic", 6],
  ["Cold Weather Songs", "Northbound", 2016, "Folk", 8],
  ["Velvet Static", "Night Cassette", 2023, "Synthpop", 6],
  ["Iron & Ivy", "Ferrous", 2018, "Rock", 7],
  ["Slow Orbit", "Sable Choir", 2015, "Ambient", 5],
  ["Glasshouse", "Juniper Lane", 2020, "Pop", 6],
  ["Vacancy Loops", "Pale Motel", 2022, "Lo-fi", 7],
];

const FIRST = [
  "Copper", "Glass", "Midnight", "Slow", "Paper", "Neon", "Winter", "Salt", "Amber", "Quiet",
  "Velvet", "Hollow", "Silver", "Coastal", "Open", "Distant",
];

const SECOND = [
  "Season", "Arcade", "Distance", "Weather", "Machines", "Harbor", "Static", "Lantern", "Fields",
  "Corridor", "Echoes", "Runway", "Tide", "Postcard", "Almanac", "Signals",
];

function build(): { albums: Album[]; tracks: Track[] } {
  const albums: Album[] = [];
  const tracks: Track[] = [];
  ALBUMS.forEach(([title, artist, year, genre, count], index) => {
    const album = index + 1;
    const ids: TrackId[] = [];
    for (let t = 0; t < count; t++) {
      const id = album * 100 + t + 1;
      const durationMs = t === 0 ? 30000 + index * 4000 : 130000 + ((index * 37 + t * 53) % 160) * 1000;
      const name = t === 0 ? "Intro" : FIRST[(index * 5 + t * 7) % FIRST.length] + " " + SECOND[(index * 11 + t * 3) % SECOND.length];
      tracks.push({ id, album, number: t + 1, title: name, durationMs });
      ids.push(id);
    }
    albums.push({ id: album, title, artist, year, genre, tracks: ids });
  });
  return { albums, tracks };
}

const LIBRARY = build();

export const ALBUM_COUNT = ALBUMS.length;

export function albums(): readonly Album[] {
  return LIBRARY.albums;
}

export function allTracks(): readonly Track[] {
  return LIBRARY.tracks;
}

export function trackOf(id: TrackId): Track | undefined {
  return LIBRARY.tracks.find((track) => track.id === id);
}

export function albumById(id: AlbumId): Album | undefined {
  return LIBRARY.albums.find((album) => album.id === id);
}

export function titleOf(id: TrackId): string {
  const track = trackOf(id);
  return track === undefined ? "" : track.title;
}

export function artistOf(id: TrackId): string {
  const track = trackOf(id);
  const album = track === undefined ? undefined : albumById(track.album);
  return album === undefined ? "" : album.artist;
}

export function durationOf(id: TrackId): number {
  const track = trackOf(id);
  return track === undefined ? 0 : track.durationMs;
}

export function albumOf(id: TrackId): AlbumId {
  const track = trackOf(id);
  return track === undefined ? 0 : track.album;
}

export function formatTime(ms: number): string {
  const secs = Math.floor(ms / 1000);
  const rest = secs % 60;
  return String(Math.floor(secs / 60)) + ":" + (rest < 10 ? "0" + rest : String(rest));
}

export function totalMinutes(tracks: readonly TrackId[]): string {
  const ms = tracks.reduce((sum, id) => sum + durationOf(id), 0);
  return String(Math.floor((ms + 30000) / 60000)) + " min";
}
