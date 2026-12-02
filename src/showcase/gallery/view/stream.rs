//! Streaming Markdown: a document that arrives in short chunks on the
//! clock, its newest block faded while it is still being written, and a
//! copy button on every block.

use std::time::Duration;

use super::super::markdown::parse;
use super::markdown_view::{SAMPLE, block};
use super::*;

/// The document cut into its blocks' sources at blank lines, a fenced
/// code block kept whole.
pub(super) fn split_blocks(source: &str) -> Vec<String> {
    let mut blocks = Vec::new();
    let mut current = String::new();
    let mut fenced = false;
    for line in source.lines() {
        if line.trim_start().starts_with("```") {
            fenced = !fenced;
        }
        if line.trim().is_empty() && !fenced {
            if !current.is_empty() {
                blocks.push(std::mem::take(&mut current));
            }
            continue;
        }
        if !current.is_empty() {
            current.push('\n');
        }
        current.push_str(line);
    }
    if !current.is_empty() {
        blocks.push(current);
    }
    blocks
}

/// The length of chunk `n`: 5 to 19 characters, the same every replay.
pub(super) fn chunk_len(n: u64) -> usize {
    let seed = n
        .wrapping_add(1)
        .wrapping_mul(6_364_136_223_846_793_005)
        .wrapping_add(1_442_695_040_888_963_407);
    5 + ((seed >> 33) % 15) as usize
}

fn block_row(source: String, writing: bool, fade: Signal<bool>, at: usize) -> AnyElement {
    let copied = source.clone();
    view()
        .test_id(&format!("stream-block-{at}"))
        .flex_row()
        .items_start()
        .gap_2()
        .opacity(move || if writing && fade.get() { 0.45_f32 } else { 1.0 })
        .transition_opacity()
        .child(
            view()
                .flex_1()
                .min_w(px(0.0))
                .gap_2()
                .children(parse(&source).into_iter().map(block)),
        )
        .child(
            button::button_with(
                locale::text("gallery.stream.copy"),
                button::ButtonVariant::Ghost,
                button::ButtonSize::Small,
                false,
                None,
                move || {
                    drop(set_clipboard(copied.clone()));
                    toast::notify(tf("gallery.stream.copied", &[]));
                },
            )
            .accessibility_label(format!("Copy block {}", at + 1)),
        )
        .into_element()
}

pub(super) fn stream_section() -> impl IntoElement {
    let shown = signal(0_usize);
    let chunk = signal(0_u64);
    let streaming = signal(false);
    let fade = signal(true);
    let total = SAMPLE.chars().count();
    effect(move || {
        set_interval(Duration::from_millis(50), move || {
            if !streaming.get_untracked() {
                return;
            }
            let next = (shown.get_untracked() + chunk_len(chunk.get_untracked())).min(total);
            batch(|| {
                shown.set(next);
                chunk.update(|n| *n += 1);
                if next == total {
                    streaming.set(false);
                }
            });
        });
    });
    let replay = move || {
        batch(|| {
            shown.set(0);
            chunk.set(0);
            streaming.set(true);
        })
    };
    layout::section(
        heading("Streaming markdown"),
        view()
            .flex_col()
            .gap_3()
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap_3()
                    .child(button::button_with(
                        locale::text("gallery.shimmer.replay"),
                        button::ButtonVariant::Outline,
                        button::ButtonSize::Small,
                        false,
                        Some("Replay the stream"),
                        replay,
                    ))
                    .child(switch_tr(
                        "gallery.stream.fade",
                        "Fade in streamed text",
                        fade,
                    )),
            )
            .child(text::muted(move || {
                let total = ("total", total.to_string());
                if streaming.get() {
                    let args = [("n", shown.get().to_string()), total];
                    tf("gallery.stream.streaming", &args)
                } else if shown.get() == 0 {
                    tf("gallery.stream.idle", &[])
                } else {
                    tf("gallery.stream.streamed", &[total])
                }
            }))
            .child(
                layout::card()
                    .test_id("stream-document")
                    .child(dynamic(move || {
                        let text: String = SAMPLE.chars().take(shown.get()).collect();
                        let blocks = split_blocks(&text);
                        let last = blocks.len().saturating_sub(1);
                        let writing = streaming.get();
                        blocks
                            .into_iter()
                            .enumerate()
                            .map(|(at, source)| block_row(source, writing && at == last, fade, at))
                            .collect::<Vec<_>>()
                    })),
            ),
    )
}

#[cfg(test)]
mod tests {
    use super::{chunk_len, split_blocks};

    #[test]
    fn blocks_split_at_blank_lines_outside_fences() {
        let doc = "# Title\n\nOne\ntwo\n\n```\na\n\nb\n```\n\n- x";
        assert_eq!(
            split_blocks(doc),
            ["# Title", "One\ntwo", "```\na\n\nb\n```", "- x"]
        );
    }

    #[test]
    fn chunks_are_five_to_nineteen_characters() {
        assert!((0..200).map(chunk_len).all(|n| (5..=19).contains(&n)));
        assert_eq!(chunk_len(7), chunk_len(7));
    }
}
