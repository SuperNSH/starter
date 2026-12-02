//! The page's store: the player, the playlist and what the library pane
//! shows. Views call its methods; only they write the signals.

use std::time::Duration;

use nsh_core::prelude::*;

use super::model::{AlbumId, TrackId, library};
use super::output;
use super::player::Player;

/// How often the simulated engine moves time on.
pub const TICK: Duration = Duration::from_millis(250);

/// One row of the playlist: `id` keys the row, so the same track can be
/// in it twice.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Entry {
    pub id: u32,
    pub track: TrackId,
}

/// The playlist the page opens with.
const STARTER_PLAYLIST: [TrackId; 6] = [102, 305, 203, 704, 506, 403];

#[derive(Clone, Copy)]
pub struct Music {
    pub player: Signal<Player>,
    pub playlist: Signal<Vec<Entry>>,
    /// The album whose tracks the library pane shows; `None`: the grid.
    pub open_album: Signal<Option<AlbumId>>,
    next_entry: Stored<u32>,
}

impl Music {
    /// The store, the engine's clock (an interval owned by the caller
    /// that writes only while something plays) and its speaker.
    pub fn new() -> Self {
        let player = signal(Player::default());
        output::attach(player);
        set_interval(TICK, move || {
            if player.with_untracked(Player::playing) {
                player.update(|p| p.tick(TICK.as_millis() as u64));
            }
        });
        let playlist = STARTER_PLAYLIST
            .iter()
            .enumerate()
            .map(|(i, &track)| Entry {
                id: i as u32 + 1,
                track,
            })
            .collect();
        Self {
            player,
            playlist: signal(playlist),
            open_album: signal(None),
            next_entry: stored(STARTER_PLAYLIST.len() as u32 + 1),
        }
    }

    pub fn act(&self, f: impl FnOnce(&mut Player)) {
        self.player.update(f);
    }

    pub fn play_album(&self, album: AlbumId, start: usize) {
        if let Some(a) = library().album(album) {
            let tracks = a.tracks.clone();
            self.act(|p| p.play_context(a.title, tracks, start));
        }
    }

    pub fn play_playlist(&self, start: usize) {
        let tracks: Vec<TrackId> = self
            .playlist
            .with_untracked(|l| l.iter().map(|e| e.track).collect());
        self.act(|p| p.play_context("Playlist", tracks, start));
    }

    pub fn add_to_playlist(&self, track: TrackId) {
        let id = self.next_entry.with(|n| {
            *n += 1;
            *n - 1
        });
        self.playlist.update(|l| l.push(Entry { id, track }));
    }

    pub fn remove_from_playlist(&self, id: u32) {
        self.playlist.update(|l| l.retain(|e| e.id != id));
    }

    /// Moves the entry `id` by `steps` rows, clamped to the list.
    pub fn move_entry(&self, id: u32, steps: i32) {
        self.playlist.update(|l| {
            move_by(l, id, steps);
        });
    }

    pub fn current(&self) -> Option<TrackId> {
        self.player.with(Player::current)
    }
}

/// Moves the entry `id` by `steps` places, clamped to the ends; returns
/// whether anything moved.
pub fn move_by(list: &mut Vec<Entry>, id: u32, steps: i32) -> bool {
    let Some(from) = list.iter().position(|e| e.id == id) else {
        return false;
    };
    let to = (from as i32 + steps).clamp(0, list.len() as i32 - 1) as usize;
    if to == from {
        return false;
    }
    let entry = list.remove(from);
    list.insert(to, entry);
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    fn list() -> Vec<Entry> {
        (1..=4).map(|id| Entry { id, track: id }).collect()
    }

    fn ids(l: &[Entry]) -> Vec<u32> {
        l.iter().map(|e| e.id).collect()
    }

    #[test]
    fn an_entry_moves_and_clamps_at_the_ends() {
        let mut l = list();
        assert!(move_by(&mut l, 2, 1));
        assert_eq!(ids(&l), [1, 3, 2, 4]);
        assert!(move_by(&mut l, 2, -10));
        assert_eq!(ids(&l), [2, 1, 3, 4]);
        assert!(!move_by(&mut l, 2, -1));
        assert!(!move_by(&mut l, 9, 1));
    }
}
