//! The music library: albums and tracks generated from fixed tables, so
//! every run (and every test) sees the same catalog.

use std::sync::LazyLock;

/// A track's id: unique across the library.
pub type TrackId = u32;

/// An album's id, also the seed of its generated cover.
pub type AlbumId = u32;

/// One track of an album.
#[derive(Clone, Debug, PartialEq)]
pub struct Track {
    pub id: TrackId,
    pub album: AlbumId,
    pub number: u32,
    pub title: String,
    pub duration_ms: u64,
}

/// One album: its tracks are ids into the library, in disc order.
#[derive(Clone, Debug, PartialEq)]
pub struct Album {
    pub id: AlbumId,
    pub title: &'static str,
    pub artist: &'static str,
    pub year: u16,
    pub genre: &'static str,
    pub tracks: Vec<TrackId>,
}

/// The whole catalog.
pub struct Library {
    pub albums: Vec<Album>,
    pub tracks: Vec<Track>,
}

/// Title, artist, year, genre and track count of each album.
const ALBUMS: &[(&str, &str, u16, &str, usize)] = &[
    ("Harbor Lights", "The Low Tides", 2019, "Indie", 7),
    ("Paper Satellites", "Mira Vance", 2021, "Electronic", 6),
    ("Cold Weather Songs", "Northbound", 2016, "Folk", 8),
    ("Velvet Static", "Night Cassette", 2023, "Synthpop", 6),
    ("Iron & Ivy", "Ferrous", 2018, "Rock", 7),
    ("Slow Orbit", "Sable Choir", 2015, "Ambient", 5),
    ("Glasshouse", "Juniper Lane", 2020, "Pop", 6),
    ("Vacancy Loops", "Pale Motel", 2022, "Lo-fi", 7),
];

const FIRST: &[&str] = &[
    "Copper", "Glass", "Midnight", "Slow", "Paper", "Neon", "Winter", "Salt", "Amber", "Quiet",
    "Velvet", "Hollow", "Silver", "Coastal", "Open", "Distant",
];

const SECOND: &[&str] = &[
    "Season", "Arcade", "Distance", "Weather", "Machines", "Harbor", "Static", "Lantern", "Fields",
    "Corridor", "Echoes", "Runway", "Tide", "Postcard", "Almanac", "Signals",
];

/// The catalog, built once.
static LIBRARY: LazyLock<Library> = LazyLock::new(build);

/// The library every part of the page reads.
pub fn library() -> &'static Library {
    &LIBRARY
}

fn build() -> Library {
    let mut albums = Vec::new();
    let mut tracks = Vec::new();
    for (a, &(title, artist, year, genre, count)) in ALBUMS.iter().enumerate() {
        let album = a as AlbumId + 1;
        let mut ids = Vec::new();
        for t in 0..count {
            let id = album * 100 + t as TrackId + 1;
            // Every album opens with a short intro, so a track end is
            // reachable in seconds; the rest run 2:10 to 4:50.
            let duration_ms = if t == 0 {
                30_000 + (a as u64 * 4_000)
            } else {
                130_000 + ((a * 37 + t * 53) % 160) as u64 * 1_000
            };
            let title = if t == 0 {
                String::from("Intro")
            } else {
                format!(
                    "{} {}",
                    FIRST[(a * 5 + t * 7) % FIRST.len()],
                    SECOND[(a * 11 + t * 3) % SECOND.len()]
                )
            };
            tracks.push(Track {
                id,
                album,
                number: t as u32 + 1,
                title,
                duration_ms,
            });
            ids.push(id);
        }
        albums.push(Album {
            id: album,
            title,
            artist,
            year,
            genre,
            tracks: ids,
        });
    }
    Library { albums, tracks }
}

impl Library {
    pub fn track(&self, id: TrackId) -> Option<&Track> {
        self.tracks.iter().find(|t| t.id == id)
    }

    pub fn album(&self, id: AlbumId) -> Option<&Album> {
        self.albums.iter().find(|a| a.id == id)
    }

    /// A track's title, or an empty string for an unknown id.
    pub fn title(&self, id: TrackId) -> String {
        self.track(id).map(|t| t.title.clone()).unwrap_or_default()
    }

    /// A track's artist, through its album.
    pub fn artist(&self, id: TrackId) -> &'static str {
        self.track(id)
            .and_then(|t| self.album(t.album))
            .map_or("", |a| a.artist)
    }

    pub fn duration(&self, id: TrackId) -> u64 {
        self.track(id).map_or(0, |t| t.duration_ms)
    }

    /// The album a track belongs to, for its cover.
    pub fn album_of(&self, id: TrackId) -> AlbumId {
        self.track(id).map_or(0, |t| t.album)
    }
}

/// `m:ss`, as players show times.
pub fn format_time(ms: u64) -> String {
    let secs = ms / 1000;
    format!("{}:{:02}", secs / 60, secs % 60)
}

/// The total length of some tracks, as `n min`.
pub fn total_minutes(tracks: &[TrackId]) -> String {
    let ms: u64 = tracks.iter().map(|&t| library().duration(t)).sum();
    format!("{} min", (ms + 30_000) / 60_000)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_catalog_is_stable_and_ids_are_unique() {
        let lib = library();
        assert_eq!(lib.albums.len(), ALBUMS.len());
        let mut ids: Vec<_> = lib.tracks.iter().map(|t| t.id).collect();
        ids.sort_unstable();
        ids.dedup();
        assert_eq!(ids.len(), lib.tracks.len());
        assert_eq!(lib.title(101), "Intro");
        assert_eq!(lib.artist(102), "The Low Tides");
        assert_eq!(lib.album_of(305), 3);
    }

    #[test]
    fn durations_are_in_range() {
        for t in &library().tracks {
            assert!((30_000..=290_000).contains(&t.duration_ms), "{t:?}");
        }
    }

    #[test]
    fn times_format_as_minutes_and_seconds() {
        assert_eq!(format_time(0), "0:00");
        assert_eq!(format_time(61_999), "1:01");
        assert_eq!(format_time(600_000), "10:00");
    }
}
