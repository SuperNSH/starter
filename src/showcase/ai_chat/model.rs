//! The simulated model: canned replies chosen by keywords, cut into
//! tokens and paced on the app clock. Deterministic, so tests and
//! screenshots see the same reply every time.

use std::time::Duration;

/// A model the picker offers: how fast it streams.
pub struct Model {
    pub id: &'static str,
    pub title: &'static str,
    /// The time between two tokens.
    pub step: Duration,
}

/// The models, fastest first; the first is the default.
pub const MODELS: [Model; 3] = [
    Model {
        id: "swift",
        title: "Swift (fast)",
        step: Duration::from_millis(30),
    },
    Model {
        id: "sage",
        title: "Sage (balanced)",
        step: Duration::from_millis(60),
    },
    Model {
        id: "atlas",
        title: "Atlas (thorough)",
        step: Duration::from_millis(90),
    },
];

/// How long the model "thinks" before its first token: the typing
/// indicator's time.
pub const THINKING: Duration = Duration::from_millis(600);

/// The model of `id`, or the default one.
pub fn model(id: Option<&str>) -> &'static Model {
    MODELS
        .iter()
        .find(|m| Some(m.id) == id)
        .unwrap_or(&MODELS[0])
}

/// What the model answers: the text, and the token after which the
/// simulated connection drops (`None`: it completes).
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Reply {
    pub text: &'static str,
    pub fails_after: Option<usize>,
}

const CODE: [&str; 2] = [
    "## Reversing a string in Rust\n\nHere is a small, **safe** function. It walks `char`s, so multi-byte text stays intact:\n\n```rust\nfn reverse(input: &str) -> String {\n    input.chars().rev().collect()\n}\n```\n\n- `chars()` yields Unicode scalar values\n- `rev()` flips the iterator\n- `collect()` builds the new `String`",
    "## Summing even numbers\n\nAn iterator chain keeps it *declarative*:\n\n```rust\nfn sum_even(values: &[i64]) -> i64 {\n    values.iter().filter(|v| *v % 2 == 0).sum()\n}\n```\n\nIt allocates nothing and reads left to right.",
];

const PLAN: [&str; 2] = [
    "### A weekend plan\n\n1. **Friday evening:** pack light and check the weather\n2. **Saturday:** a long walk in the morning, a museum after lunch\n3. **Sunday:** a slow breakfast, then home before dark\n\nKeep *one* slot free for whatever you find on the way.",
    "### Another take\n\n1. Pick **one** goal for the weekend\n2. Block the time for it first\n3. Leave the rest unplanned\n\nLess is more: a plan that fits is a plan you follow.",
];

const MARKDOWN: [&str; 2] = [
    "# Markdown, rendered\n\nReplies can use **bold**, *italic* and `inline code`.\n\n## Lists\n\n- bullets for loose points\n- numbers for steps\n\n## Code\n\n```text\nfenced blocks keep    their spacing\n```",
    "## Formatting at a glance\n\n- **Bold** for the key term\n- *Italic* for a nuance\n- `code` for names you type\n\n1. Headings structure a long answer\n2. Lists split it into steps",
];

const GREETING: [&str; 2] = [
    "Hello! I am a **simulated** assistant: my replies stream token by token on the app clock. Ask me for *code*, a *plan* or some *markdown*.",
    "Hi again. Everything I say is canned, chosen by keywords in your message, so it is the same on every run.",
];

const FAILING: &str =
    "Let me look into that. First I will check the connection, then the service, and then";

const RECOVERED: &str = "This time the connection held. A **failed** reply keeps what had arrived, says why it stopped, and offers *Retry*, which asks again.";

const FALLBACK: [&str; 2] = [
    "I am a simulated model, so I only know a few topics. Try:\n\n- *Write a Rust function*\n- *Plan my weekend*\n- *Show me markdown*\n- *Trigger an error*",
    "Still simulated here. Each reply is picked by keywords in your message and streamed at the pace of the model you picked.",
];

/// The reply to `prompt`; `attempt` counts regenerations and retries, so
/// each one gives another variant, and a retried failure succeeds.
pub fn reply_for(prompt: &str, attempt: u32) -> Reply {
    let prompt = prompt.to_lowercase();
    let has = |words: &[&str]| words.iter().any(|word| prompt.contains(word));
    let variant = |texts: [&'static str; 2]| texts[attempt as usize % 2];
    let text = if has(&["error", "fail", "break"]) {
        if attempt == 0 {
            return Reply {
                text: FAILING,
                fails_after: Some(12),
            };
        }
        RECOVERED
    } else if has(&["code", "rust", "function", "snippet"]) {
        variant(CODE)
    } else if has(&["plan", "steps", "weekend", "trip"]) {
        variant(PLAN)
    } else if has(&["markdown", "format"]) {
        variant(MARKDOWN)
    } else if has(&["hello", "hi ", "hey"]) || prompt.trim() == "hi" {
        variant(GREETING)
    } else {
        variant(FALLBACK)
    };
    Reply {
        text,
        fails_after: None,
    }
}

/// `text` as the model streams it: a word with the space after it, or a
/// line break, per token. Joined, the tokens are `text` again.
pub fn tokens(text: &str) -> Vec<&str> {
    let mut out = Vec::new();
    let mut start = 0;
    let mut in_space = false;
    for (at, c) in text.char_indices() {
        if c == '\n' {
            if start < at {
                out.push(&text[start..at]);
            }
            out.push(&text[at..at + 1]);
            start = at + 1;
            in_space = false;
        } else if c.is_whitespace() {
            in_space = true;
        } else if in_space {
            out.push(&text[start..at]);
            start = at;
            in_space = false;
        }
    }
    if start < text.len() {
        out.push(&text[start..]);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tokens_join_back_into_the_text() {
        for text in CODE.iter().chain(&PLAN).chain(&MARKDOWN) {
            assert_eq!(tokens(text).concat(), *text);
        }
        assert_eq!(tokens("a b\n\nc"), vec!["a ", "b", "\n", "\n", "c"]);
    }

    #[test]
    fn keywords_pick_the_reply_and_attempts_vary_it() {
        assert!(
            reply_for("Write a Rust function", 0)
                .text
                .contains("```rust")
        );
        assert_ne!(
            reply_for("rust", 0).text,
            reply_for("rust", 1).text,
            "a regeneration answers differently"
        );
        assert!(reply_for("Plan my weekend", 0).text.contains("1. "));
    }

    #[test]
    fn an_error_prompt_fails_once_then_recovers() {
        let first = reply_for("Trigger an error", 0);
        assert!(
            first
                .fails_after
                .is_some_and(|n| n < tokens(first.text).len())
        );
        assert_eq!(reply_for("Trigger an error", 1).fails_after, None);
    }

    #[test]
    fn an_unknown_model_is_the_default() {
        assert_eq!(model(Some("nope")).id, "swift");
        assert_eq!(model(Some("atlas")).id, "atlas");
    }
}
