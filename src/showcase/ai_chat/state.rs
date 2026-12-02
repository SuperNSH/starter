//! The chat's state: the conversations, the one reply being streamed, the
//! draft and the model. Every change goes through [`Chat`]'s methods.

use nsh_core::prelude::*;

use super::model::{self, THINKING};

/// Who wrote a message.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Role {
    User,
    Assistant,
}

/// Where an assistant message is in its life.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Status {
    /// Finished (every user message is).
    Done,
    /// Asked, no token yet: the typing indicator.
    Thinking,
    /// Tokens arriving.
    Streaming,
    /// Stopped by the user.
    Stopped,
    /// The simulated connection dropped.
    Failed,
}

/// One message of a conversation.
#[derive(Clone, Debug, PartialEq)]
pub struct Message {
    pub id: u64,
    pub role: Role,
    pub text: String,
    /// When it was sent or began, in Unix milliseconds of the app clock.
    pub at_ms: f64,
    pub status: Status,
    /// The model that wrote it (assistant messages).
    pub model: &'static str,
    /// Which answer this is to its prompt (regenerations count up).
    pub attempt: u32,
}

/// A conversation: its title and messages, oldest first.
#[derive(Clone, Debug, PartialEq)]
pub struct Conversation {
    pub id: u64,
    pub title: String,
    pub messages: Vec<Message>,
}

/// The title a conversation has until its first message names it.
pub const UNTITLED: &str = "New chat";

/// The chat's state, a `Copy` handle over the page's signals.
#[derive(Clone, Copy)]
pub struct Chat {
    pub conversations: Signal<Vec<Conversation>>,
    pub current: Signal<u64>,
    pub draft: Signal<String>,
    pub model: Signal<Option<SharedString>>,
    /// The assistant message being produced, while one is.
    pub busy: Signal<Option<u64>>,
    next_id: Stored<u64>,
    task: Stored<Option<Spawned<()>>>,
    /// The page's owner: a reply streams under it, so it outlives the
    /// list cell whose button asked for it.
    owner: Stored<Owner>,
}

impl Chat {
    /// A chat with two conversations to switch between, the first open.
    pub fn new() -> Self {
        let chat = Self {
            conversations: signal(Vec::new()),
            current: signal(0),
            draft: signal(String::new()),
            model: signal(Some(model::MODELS[0].id.into())),
            busy: signal(None),
            next_id: stored(1),
            task: stored(None),
            owner: stored(Owner::current()),
        };
        let welcome = chat.id();
        let earlier = chat.id();
        let hello = chat.id();
        let reply = chat.id();
        chat.conversations.set(vec![
            Conversation {
                id: welcome,
                title: UNTITLED.into(),
                messages: Vec::new(),
            },
            Conversation {
                id: earlier,
                title: "Say hello".into(),
                messages: vec![
                    message(hello, Role::User, "Hello there", Status::Done, 0),
                    message(
                        reply,
                        Role::Assistant,
                        model::reply_for("hello", 0).text,
                        Status::Done,
                        0,
                    ),
                ],
            },
        ]);
        chat.current.set(welcome);
        chat
    }

    fn id(&self) -> u64 {
        self.next_id.with(|n| {
            *n += 1;
            *n
        })
    }

    /// The open conversation's messages (tracked).
    pub fn messages(&self) -> Vec<Message> {
        let current = self.current.get();
        self.conversations.with(|all| {
            all.iter()
                .find(|c| c.id == current)
                .map(|c| c.messages.clone())
                .unwrap_or_default()
        })
    }

    /// The open conversation's title (tracked).
    pub fn title(&self) -> String {
        let current = self.current.get();
        self.conversations.with(|all| {
            all.iter()
                .find(|c| c.id == current)
                .map_or_else(String::new, |c| c.title.clone())
        })
    }

    fn edit(&self, conversation: u64, f: impl FnOnce(&mut Conversation)) {
        self.conversations.update(|all| {
            if let Some(c) = all.iter_mut().find(|c| c.id == conversation) {
                f(c);
            }
        });
    }

    fn edit_message(&self, id: u64, f: impl FnOnce(&mut Message)) {
        self.conversations.update(|all| {
            if let Some(m) = all
                .iter_mut()
                .flat_map(|c| c.messages.iter_mut())
                .find(|m| m.id == id)
            {
                f(m);
            }
        });
    }

    /// Sends the draft, when there is one and no reply is under way.
    pub fn send(&self) {
        let prompt = self.draft.get_untracked().trim().to_owned();
        if prompt.is_empty() || self.busy.get_untracked().is_some() {
            return;
        }
        self.draft.set(String::new());
        self.ask(prompt);
    }

    /// Sends `prompt` as the user's message and asks for a reply.
    pub fn ask(&self, prompt: String) {
        if self.busy.get_untracked().is_some() {
            return;
        }
        let conversation = self.current.get_untracked();
        let mine = message(self.id(), Role::User, &prompt, Status::Done, 0);
        let reply = self.placeholder(0);
        let reply_id = reply.id;
        self.edit(conversation, |c| {
            if c.messages.is_empty() {
                c.title = title_of(&prompt);
            }
            c.messages.push(mine);
            c.messages.push(reply);
        });
        self.stream(reply_id, prompt, 0);
    }

    /// Answers the last prompt again in place of the last reply: the
    /// Regenerate and Retry actions.
    pub fn regenerate(&self) {
        if self.busy.get_untracked().is_some() {
            return;
        }
        let messages = self.messages_untracked();
        let Some(last) = messages.last().filter(|m| m.role == Role::Assistant) else {
            return;
        };
        let Some(prompt) = messages.iter().rev().find(|m| m.role == Role::User) else {
            return;
        };
        let attempt = last.attempt + 1;
        let (old, prompt) = (last.id, prompt.text.clone());
        let reply = self.placeholder(attempt);
        let reply_id = reply.id;
        self.edit(self.current.get_untracked(), |c| {
            c.messages.retain(|m| m.id != old);
            c.messages.push(reply);
        });
        self.stream(reply_id, prompt, attempt);
    }

    fn messages_untracked(&self) -> Vec<Message> {
        untracked(|| self.messages())
    }

    fn placeholder(&self, attempt: u32) -> Message {
        let model = model::model(self.model.get_untracked().as_deref()).id;
        Message {
            model,
            attempt,
            ..message(self.id(), Role::Assistant, "", Status::Thinking, 0)
        }
    }

    /// Streams the reply to `prompt` into message `id`, on the app clock.
    fn stream(&self, id: u64, prompt: String, attempt: u32) {
        let chat = *self;
        self.busy.set(Some(id));
        let step = model::model(self.model.get_untracked().as_deref()).step;
        let task = self.owner.get().run(|| {
            spawn(async move {
                let reply = model::reply_for(&prompt, attempt);
                timer(THINKING).await;
                for (at, token) in model::tokens(reply.text).into_iter().enumerate() {
                    if reply.fails_after == Some(at) {
                        chat.finish(id, Status::Failed);
                        return;
                    }
                    chat.edit_message(id, |m| {
                        m.status = Status::Streaming;
                        m.text.push_str(token);
                    });
                    timer(step).await;
                }
                chat.finish(id, Status::Done);
            })
        });
        self.task.with(|slot| *slot = Some(task));
    }

    fn finish(&self, id: u64, status: Status) {
        self.edit_message(id, |m| m.status = status);
        self.busy.set(None);
    }

    /// Halts the reply under way where it is.
    pub fn stop(&self) {
        if let Some(task) = self.task.with(Option::take) {
            task.cancel();
        }
        if let Some(id) = self.busy.get_untracked() {
            self.edit_message(id, |m| m.status = Status::Stopped);
            self.busy.set(None);
        }
    }

    /// Opens conversation `id`; a reply under way elsewhere stops.
    pub fn open(&self, id: u64) {
        if self.current.get_untracked() != id {
            self.stop();
            self.current.set(id);
        }
    }

    /// Starts an empty conversation and opens it, or opens the empty one
    /// that already exists.
    pub fn new_conversation(&self) {
        let empty = self
            .conversations
            .with_untracked(|all| all.iter().find(|c| c.messages.is_empty()).map(|c| c.id));
        let id = empty.unwrap_or_else(|| {
            let id = self.id();
            self.conversations.update(|all| {
                all.insert(
                    0,
                    Conversation {
                        id,
                        title: UNTITLED.into(),
                        messages: Vec::new(),
                    },
                )
            });
            id
        });
        self.open(id);
    }

    /// Renames the open conversation; a blank name keeps the old one.
    pub fn rename(&self, title: &str) {
        let title = title.trim();
        if !title.is_empty() {
            self.edit(self.current.get_untracked(), |c| c.title = title.to_owned());
        }
    }

    /// Deletes the open conversation and opens the next one (a fresh one
    /// when it was the last).
    pub fn delete_current(&self) {
        self.stop();
        let current = self.current.get_untracked();
        self.conversations
            .update(|all| all.retain(|c| c.id != current));
        match self
            .conversations
            .with_untracked(|all| all.first().map(|c| c.id))
        {
            Some(next) => self.current.set(next),
            None => self.new_conversation(),
        }
    }
}

fn message(id: u64, role: Role, text: &str, status: Status, attempt: u32) -> Message {
    Message {
        id,
        role,
        text: text.to_owned(),
        at_ms: nsh_core::time::unix_ms(),
        status,
        model: model::MODELS[0].id,
        attempt,
    }
}

/// A conversation's title from its first prompt: its first line, cut at a
/// word near 32 characters.
pub fn title_of(prompt: &str) -> String {
    let line = prompt.lines().next().unwrap_or_default().trim();
    if line.chars().count() <= 32 {
        return line.to_owned();
    }
    let cut: String = line.chars().take(32).collect();
    let cut = cut.rsplit_once(' ').map_or(cut.as_str(), |(head, _)| head);
    format!("{}…", cut.trim_end())
}

/// `at_ms` as the 24-hour time of day (UTC, the app clock's zone here).
pub fn clock_time(at_ms: f64) -> String {
    let minutes = (at_ms / 60_000.0).floor() as i64;
    format!(
        "{:02}:{:02}",
        minutes.div_euclid(60).rem_euclid(24),
        minutes.rem_euclid(60)
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn titles_come_from_the_first_line_cut_at_a_word() {
        assert_eq!(title_of("Plan my weekend\nplease"), "Plan my weekend");
        assert_eq!(
            title_of("Write a Rust function that reverses every word"),
            "Write a Rust function that…"
        );
    }

    #[test]
    fn clock_time_reads_hours_and_minutes() {
        assert_eq!(clock_time(0.0), "00:00");
        assert_eq!(clock_time((13 * 60 + 5) as f64 * 60_000.0), "13:05");
    }
}
