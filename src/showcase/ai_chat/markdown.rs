//! A small markdown reader for the assistant's replies: headings, bold,
//! italic, inline code, fenced code blocks and bulleted or numbered
//! lists. It reads half-written text too: a reply is parsed again on every
//! token, so an unclosed fence or marker styles what follows it.

/// How a run of inline text is drawn.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Style {
    pub bold: bool,
    pub italic: bool,
    pub code: bool,
}

/// A run of inline text in one style.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Span {
    pub text: String,
    pub style: Style,
}

/// One block of a reply.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Block {
    /// `#` to `###`.
    Heading { level: u8, spans: Vec<Span> },
    /// Lines joined until a blank line or another block.
    Paragraph(Vec<Span>),
    /// A fenced block; `closed` is false while its closing fence has not
    /// arrived yet.
    Code {
        lang: String,
        code: String,
        closed: bool,
    },
    /// `- ` or `* ` items.
    Bullets(Vec<Vec<Span>>),
    /// `1. ` items, numbered from `start`.
    Numbered { start: u32, items: Vec<Vec<Span>> },
}

/// The blocks of `source`, in order.
pub fn parse(source: &str) -> Vec<Block> {
    let mut blocks = Vec::new();
    let mut paragraph: Vec<&str> = Vec::new();
    let mut lines = source.lines().peekable();
    let flush = |paragraph: &mut Vec<&str>, blocks: &mut Vec<Block>| {
        if !paragraph.is_empty() {
            blocks.push(Block::Paragraph(inline(&paragraph.join(" "))));
            paragraph.clear();
        }
    };
    while let Some(line) = lines.next() {
        let trimmed = line.trim_start();
        if let Some(lang) = trimmed.strip_prefix("```") {
            flush(&mut paragraph, &mut blocks);
            let mut code = Vec::new();
            let mut closed = false;
            for body in lines.by_ref() {
                if body.trim_start().starts_with("```") {
                    closed = true;
                    break;
                }
                code.push(body);
            }
            blocks.push(Block::Code {
                lang: lang.trim().to_owned(),
                code: code.join("\n"),
                closed,
            });
        } else if trimmed.is_empty() {
            flush(&mut paragraph, &mut blocks);
        } else if let Some((level, rest)) = heading(trimmed) {
            flush(&mut paragraph, &mut blocks);
            blocks.push(Block::Heading {
                level,
                spans: inline(rest),
            });
        } else if let Some(item) = bullet(trimmed) {
            flush(&mut paragraph, &mut blocks);
            match blocks.last_mut() {
                Some(Block::Bullets(items)) => items.push(inline(item)),
                _ => blocks.push(Block::Bullets(vec![inline(item)])),
            }
        } else if let Some((number, item)) = numbered(trimmed) {
            flush(&mut paragraph, &mut blocks);
            match blocks.last_mut() {
                Some(Block::Numbered { items, .. }) => items.push(inline(item)),
                _ => blocks.push(Block::Numbered {
                    start: number,
                    items: vec![inline(item)],
                }),
            }
        } else {
            paragraph.push(trimmed);
        }
    }
    flush(&mut paragraph, &mut blocks);
    blocks
}

fn heading(line: &str) -> Option<(u8, &str)> {
    let level = line.chars().take_while(|c| *c == '#').count();
    if !(1..=3).contains(&level) {
        return None;
    }
    line[level..]
        .strip_prefix(' ')
        .map(|rest| (level as u8, rest))
}

fn bullet(line: &str) -> Option<&str> {
    line.strip_prefix("- ").or_else(|| line.strip_prefix("* "))
}

fn numbered(line: &str) -> Option<(u32, &str)> {
    let digits = line.chars().take_while(char::is_ascii_digit).count();
    if digits == 0 {
        return None;
    }
    let rest = line[digits..].strip_prefix(". ")?;
    Some((line[..digits].parse().ok()?, rest))
}

/// The styled runs of one line: `` `code` ``, `**bold**`, `*italic*` or
/// `_italic_`. A lone `*` between spaces stays a character.
pub fn inline(line: &str) -> Vec<Span> {
    let mut spans: Vec<Span> = Vec::new();
    let mut style = Style::default();
    let mut current = String::new();
    let chars: Vec<char> = line.chars().collect();
    let mut i = 0;
    let push = |current: &mut String, style: Style, spans: &mut Vec<Span>| {
        if !current.is_empty() {
            spans.push(Span {
                text: std::mem::take(current),
                style,
            });
        }
    };
    while i < chars.len() {
        let c = chars[i];
        let next = chars.get(i + 1).copied();
        if c == '`' {
            push(&mut current, style, &mut spans);
            style.code = !style.code;
            i += 1;
        } else if style.code {
            current.push(c);
            i += 1;
        } else if c == '*' && next == Some('*') {
            push(&mut current, style, &mut spans);
            style.bold = !style.bold;
            i += 2;
        } else if (c == '*' || c == '_') && marks_italic(&chars, i, style.italic) {
            push(&mut current, style, &mut spans);
            style.italic = !style.italic;
            i += 1;
        } else {
            current.push(c);
            i += 1;
        }
    }
    push(&mut current, style, &mut spans);
    spans
}

/// Whether the `*` or `_` at `at` opens (followed by a non-space, after a
/// non-word character) or closes (after a non-space) an italic run.
fn marks_italic(chars: &[char], at: usize, open: bool) -> bool {
    let before = at.checked_sub(1).map(|i| chars[i]);
    let after = chars.get(at + 1).copied();
    if open {
        before.is_some_and(|c| !c.is_whitespace())
    } else {
        after.is_some_and(|c| !c.is_whitespace()) && before.is_none_or(|c| !c.is_alphanumeric())
    }
}

/// The text of `spans` without styling.
pub fn plain(spans: &[Span]) -> String {
    spans.iter().map(|span| span.text.as_str()).collect()
}

/// The first block of `source` as plain text: a list row's preview.
pub fn preview(source: &str) -> String {
    match parse(source).into_iter().next() {
        Some(Block::Heading { spans, .. } | Block::Paragraph(spans)) => plain(&spans),
        Some(Block::Bullets(items) | Block::Numbered { items, .. }) => {
            items.first().map(|item| plain(item)).unwrap_or_default()
        }
        Some(Block::Code { code, .. }) => code,
        None => String::new(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn span(text: &str, bold: bool, italic: bool, code: bool) -> Span {
        Span {
            text: text.to_owned(),
            style: Style { bold, italic, code },
        }
    }

    #[test]
    fn inline_markers_style_their_runs() {
        assert_eq!(
            inline("a **b** *c* `d*e`"),
            vec![
                span("a ", false, false, false),
                span("b", true, false, false),
                span(" ", false, false, false),
                span("c", false, true, false),
                span(" ", false, false, false),
                span("d*e", false, false, true),
            ]
        );
    }

    #[test]
    fn a_lone_star_and_snake_case_stay_text() {
        assert_eq!(plain(&inline("2 * 3 = 6")), "2 * 3 = 6");
        assert_eq!(inline("snake_case_name").len(), 1);
    }

    #[test]
    fn an_unclosed_marker_styles_the_rest_while_streaming() {
        assert_eq!(
            inline("so **bol"),
            vec![
                span("so ", false, false, false),
                span("bol", true, false, false)
            ]
        );
    }

    #[test]
    fn headings_lists_and_paragraphs() {
        let blocks = parse("# Title\nOne\ntwo\n\n- a\n- b\n\n3. c\n4. d\n### Small");
        assert_eq!(blocks.len(), 5);
        assert!(matches!(&blocks[0], Block::Heading { level: 1, .. }));
        assert_eq!(blocks[1], Block::Paragraph(inline("One two")));
        assert!(matches!(&blocks[2], Block::Bullets(items) if items.len() == 2));
        assert!(matches!(&blocks[3], Block::Numbered { start: 3, items } if items.len() == 2));
        assert!(matches!(&blocks[4], Block::Heading { level: 3, .. }));
    }

    #[test]
    fn fenced_code_keeps_its_lines_and_language() {
        let blocks = parse("Look:\n```rust\nfn a() {\n    *b\n}\n```\nDone");
        assert_eq!(
            blocks[1],
            Block::Code {
                lang: "rust".into(),
                code: "fn a() {\n    *b\n}".into(),
                closed: true
            }
        );
        assert_eq!(blocks[2], Block::Paragraph(inline("Done")));
    }

    #[test]
    fn an_open_fence_is_a_code_block_still_arriving() {
        let blocks = parse("```\nlet x");
        assert_eq!(
            blocks,
            vec![Block::Code {
                lang: String::new(),
                code: "let x".into(),
                closed: false
            }]
        );
    }

    #[test]
    fn a_preview_is_the_first_block_without_markers() {
        assert_eq!(preview("## Big **news**\n\nmore"), "Big news");
        assert_eq!(preview("- *one*\n- two"), "one");
        assert_eq!(preview(""), "");
    }

    #[test]
    fn seven_hashes_or_no_space_is_not_a_heading() {
        assert!(matches!(&parse("####### x")[0], Block::Paragraph(_)));
        assert!(matches!(&parse("#tag")[0], Block::Paragraph(_)));
    }
}
