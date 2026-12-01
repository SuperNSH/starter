//! The notification inbox: every notification the app raised, kept in the
//! app whether or not the system showed it, newest first and capped. The
//! system notification is the platform page's; this is what stays after it.

use nsh_core::prelude::*;

/// The most entries kept; the oldest go first.
pub const INBOX_MAX: usize = 50;

/// One notification as the inbox keeps it.
#[derive(Clone, Debug, PartialEq)]
pub struct Entry {
    pub id: u64,
    pub title: String,
    pub body: String,
    /// When it came, in engine milliseconds.
    pub at_ms: f64,
    pub read: bool,
    /// Whether the system showed it too (else only a toast did).
    pub shown_by_system: bool,
}

/// The entries, newest first.
#[derive(Clone, Default, PartialEq)]
pub struct Inbox {
    pub entries: Vec<Entry>,
    next_id: u64,
}

impl Inbox {
    /// Adds an entry at the top, dropping the oldest past [`INBOX_MAX`].
    pub fn push(&mut self, title: String, body: String, at_ms: f64, shown_by_system: bool) -> u64 {
        self.next_id += 1;
        self.entries.insert(
            0,
            Entry {
                id: self.next_id,
                title,
                body,
                at_ms,
                read: false,
                shown_by_system,
            },
        );
        self.entries.truncate(INBOX_MAX);
        self.next_id
    }

    /// How many are unread.
    pub fn unread(&self) -> usize {
        self.entries.iter().filter(|e| !e.read).count()
    }
}

fn inbox() -> Signal<Inbox> {
    global::<Inbox>()
}

/// The inbox. Tracked.
pub fn entries() -> Vec<Entry> {
    inbox().get().entries
}

/// The unread count. Tracked.
pub fn unread() -> usize {
    inbox().with(Inbox::unread)
}

/// Files a notification in the inbox; returns its id.
pub fn record(title: impl Into<String>, body: impl Into<String>, shown_by_system: bool) -> u64 {
    let at = crate::services::time::now_ms();
    let (title, body) = (title.into(), body.into());
    let mut id = 0;
    inbox().update(|i| id = i.push(title, body, at, shown_by_system));
    id
}

/// Marks one entry read.
pub fn mark_read(id: u64) {
    inbox().update(|i| {
        if let Some(entry) = i.entries.iter_mut().find(|e| e.id == id) {
            entry.read = true;
        }
    });
}

/// Marks every entry read.
pub fn mark_all_read() {
    inbox().update(|i| i.entries.iter_mut().for_each(|e| e.read = true));
}

/// Empties the inbox.
pub fn clear() {
    inbox().update(|i| i.entries.clear());
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_newest_is_first_and_the_cap_drops_the_oldest() {
        let mut inbox = Inbox::default();
        for n in 0..INBOX_MAX + 3 {
            inbox.push(format!("n{n}"), String::new(), n as f64, true);
        }
        assert_eq!(inbox.entries.len(), INBOX_MAX);
        assert_eq!(inbox.entries[0].title, format!("n{}", INBOX_MAX + 2));
        assert_eq!(inbox.unread(), INBOX_MAX);
    }
}
