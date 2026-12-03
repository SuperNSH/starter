use nsh_core::prelude::*;

pub const INBOX_MAX: usize = 50;

#[derive(Clone, Debug, PartialEq)]
pub struct Entry {
    pub id: u64,
    pub title: String,
    pub body: String,
    pub at_ms: f64,
    pub read: bool,
    pub shown_by_system: bool,
}

#[derive(Clone, Default, PartialEq)]
pub struct Inbox {
    pub entries: Vec<Entry>,
    next_id: u64,
}

impl Inbox {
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

    pub fn unread(&self) -> usize {
        self.entries.iter().filter(|e| !e.read).count()
    }
}

fn inbox() -> Signal<Inbox> {
    global::<Inbox>()
}

pub fn entries() -> Vec<Entry> {
    inbox().get().entries
}

pub fn unread() -> usize {
    inbox().with(Inbox::unread)
}

pub fn record(title: impl Into<String>, body: impl Into<String>, shown_by_system: bool) -> u64 {
    let at = crate::services::time::now_ms();
    let (title, body) = (title.into(), body.into());
    let mut id = 0;
    inbox().update(|i| id = i.push(title, body, at, shown_by_system));
    id
}

pub fn mark_read(id: u64) {
    inbox().update(|i| {
        if let Some(entry) = i.entries.iter_mut().find(|e| e.id == id) {
            entry.read = true;
        }
    });
}

pub fn mark_all_read() {
    inbox().update(|i| i.entries.iter_mut().for_each(|e| e.read = true));
}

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
