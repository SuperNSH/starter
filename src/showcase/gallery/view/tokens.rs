//! A token input: a message composer whose references (a mention, a
//! command, a skill, an attached image) read as tokens in its preview,
//! inserted from buttons or typed.

use super::*;

/// What a token refers to.
#[derive(Clone, Copy, PartialEq, Debug)]
pub(super) enum Kind {
    Person,
    Command,
    Skill,
    Image,
}

/// A run of the message: plain text, or a token and its kind.
#[derive(Clone, PartialEq, Debug)]
pub(super) enum Piece {
    Text(String),
    Token(Kind, String),
}

/// The message cut into text and tokens: `@name`, `/command`, `$skill`
/// at a word's start, and `[Image n]`.
pub(super) fn pieces(message: &str) -> Vec<Piece> {
    let mut out: Vec<Piece> = Vec::new();
    let mut plain = String::new();
    let mut rest = message;
    let mut at_word_start = true;
    while let Some(c) = rest.chars().next() {
        let token = match c {
            '[' if rest.starts_with("[Image ") => rest.find(']').map(|end| (Kind::Image, end + 1)),
            '@' | '/' | '$' if at_word_start => {
                let end = rest[1..]
                    .find(|ch: char| !(ch.is_alphanumeric() || ch == '-' || ch == '_'))
                    .map_or(rest.len(), |e| e + 1);
                let kind = match c {
                    '@' => Kind::Person,
                    '/' => Kind::Command,
                    _ => Kind::Skill,
                };
                (end > 1).then_some((kind, end))
            }
            _ => None,
        };
        match token {
            Some((kind, end)) => {
                if !plain.is_empty() {
                    out.push(Piece::Text(std::mem::take(&mut plain)));
                }
                out.push(Piece::Token(kind, rest[..end].to_owned()));
                rest = &rest[end..];
                at_word_start = false;
            }
            None => {
                plain.push(c);
                at_word_start = c.is_whitespace();
                rest = &rest[c.len_utf8()..];
            }
        }
    }
    if !plain.is_empty() {
        out.push(Piece::Text(plain));
    }
    out
}

fn tint(kind: Kind) -> AdaptiveColor {
    match kind {
        Kind::Person => theme().chart_1,
        Kind::Command => theme().chart_2,
        Kind::Skill => theme().chart_3,
        Kind::Image => theme().chart_4,
    }
}

fn preview(message: Signal<String>) -> impl IntoElement {
    dynamic(move || {
        let runs = message.with(|m| pieces(m));
        text("")
            .text_sm()
            .text_color(move || theme().foreground)
            .children(runs.into_iter().map(|piece| {
                match piece {
                    Piece::Text(t) => text(t).into_element(),
                    Piece::Token(kind, t) => text(t)
                        .font_weight(FontWeight::SEMIBOLD)
                        .bg(move || tint(kind).opacity(0.18))
                        .text_color(move || tint(kind))
                        .into_element(),
                }
            }))
            .into_element()
    })
}

pub(super) fn tokens_section() -> impl IntoElement {
    let message = signal("Ask @alice to review [Image 1] 🙂".to_owned());
    // The last message sent and its reference count; the line words it.
    let sent = signal(None::<(String, usize)>);
    let insert = move |token: &'static str| {
        move || {
            message.update(|m| {
                if !m.is_empty() && !m.ends_with(' ') {
                    m.push(' ');
                }
                m.push_str(token);
                m.push(' ');
            })
        }
    };
    let references = move || {
        message.with(|m| {
            pieces(m)
                .iter()
                .filter(|p| matches!(p, Piece::Token(..)))
                .count()
        })
    };
    layout::section(
        heading("Token input"),
        view()
            .flex_col()
            .gap_3()
            .child(
                field::multiline_field(message, "")
                    .placeholder(locale::text("gallery.tokens.placeholder"))
                    .test_id("token-composer"),
            )
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_2()
                    .child(button::button_with(
                        locale::text("gallery.tokens.mention"),
                        button::ButtonVariant::Outline,
                        button::ButtonSize::Small,
                        false,
                        Some("Mention someone"),
                        insert("@alice"),
                    ))
                    .child(button::button_with(
                        locale::text("gallery.tokens.command"),
                        button::ButtonVariant::Outline,
                        button::ButtonSize::Small,
                        false,
                        Some("Insert command"),
                        insert("/commit-pr"),
                    ))
                    .child(button::button_with(
                        locale::text("gallery.tokens.skill"),
                        button::ButtonVariant::Outline,
                        button::ButtonSize::Small,
                        false,
                        Some("Insert skill"),
                        insert("$nsh"),
                    ))
                    .child(button::button_with(
                        locale::text("gallery.tokens.image"),
                        button::ButtonVariant::Outline,
                        button::ButtonSize::Small,
                        false,
                        Some("Attach image"),
                        insert("[Image 2]"),
                    ))
                    .child(view().flex_1())
                    .child(button::button_with(
                        locale::text("gallery.messaging.send"),
                        button::ButtonVariant::Primary,
                        button::ButtonSize::Small,
                        move || message.with(|m| m.trim().is_empty()),
                        Some("Send message"),
                        move || {
                            let count = references();
                            let text = message.get_untracked();
                            batch(|| {
                                sent.set(Some((text.trim().to_owned(), count)));
                                message.set(String::new());
                            });
                        },
                    )),
            )
            .child(
                layout::card()
                    .test_id("token-preview")
                    .child(preview(message)),
            )
            .child(text::muted(move || match sent.get() {
                Some((text, n)) => {
                    let args = [("text", text), ("n", n.to_string())];
                    tf("gallery.tokens.sent", &args)
                }
                None => tf(
                    "gallery.tokens.references",
                    &[("n", references().to_string())],
                ),
            })),
    )
}

#[cfg(test)]
mod tests {
    use super::{Kind, Piece, pieces};

    #[test]
    fn references_become_tokens_and_the_rest_stays_text() {
        assert_eq!(
            pieces("Ask @alice to run /commit-pr on [Image 1]"),
            [
                Piece::Text("Ask ".into()),
                Piece::Token(Kind::Person, "@alice".into()),
                Piece::Text(" to run ".into()),
                Piece::Token(Kind::Command, "/commit-pr".into()),
                Piece::Text(" on ".into()),
                Piece::Token(Kind::Image, "[Image 1]".into()),
            ]
        );
        // Mid-word marks and a bare mark are text.
        assert_eq!(
            pieces("a@b costs $ 5 and/or $nsh"),
            [
                Piece::Text("a@b costs $ 5 and/or ".into()),
                Piece::Token(Kind::Skill, "$nsh".into()),
            ]
        );
    }
}
