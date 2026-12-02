//! A small Markdown reader for the gallery's renderer: headings, emphasis,
//! inline code, links, lists, quotes, fenced code, tables and rules. Flat
//! inlines (no nesting) keep it short; `text_view` is the full renderer.

/// A run of text and how it is set.
#[derive(Clone, PartialEq, Debug)]
pub enum Inline {
    Text(String),
    Strong(String),
    Em(String),
    Code(String),
    Link { text: String, url: String },
}

/// A block of the document.
#[derive(Clone, PartialEq, Debug)]
pub enum Block {
    Heading(u8, Vec<Inline>),
    Paragraph(Vec<Inline>),
    List {
        ordered: bool,
        items: Vec<Vec<Inline>>,
    },
    Quote(Vec<Inline>),
    Code {
        lang: String,
        body: String,
    },
    Table {
        header: Vec<Vec<Inline>>,
        rows: Vec<Vec<Vec<Inline>>>,
    },
    Rule,
}

/// The text between `open` at the start of `s` and the next `close`, and
/// the rest after it.
fn delimited<'a>(s: &'a str, open: &str, close: &str) -> Option<(&'a str, &'a str)> {
    let body = s.strip_prefix(open)?;
    let end = body.find(close)?;
    (end > 0).then(|| (&body[..end], &body[end + close.len()..]))
}

/// Emphasis between `mark`s at the start of `s`, as CommonMark flanks it:
/// no space inside either mark, and `_` never inside a word (`snake_case`).
fn emphasis<'a>(s: &'a str, mark: &str, prev: Option<char>) -> Option<(&'a str, &'a str)> {
    let word = |c: Option<char>| c.is_some_and(char::is_alphanumeric);
    let underscore = mark.starts_with('_');
    if underscore && word(prev) {
        return None;
    }
    let body = s.strip_prefix(mark)?;
    if body.starts_with(char::is_whitespace) {
        return None;
    }
    body.match_indices(mark).find_map(|(end, _)| {
        let inner = &body[..end];
        let rest = &body[end + mark.len()..];
        let closes = !inner.is_empty()
            && !inner.ends_with(char::is_whitespace)
            && !(underscore && word(rest.chars().next()));
        closes.then_some((inner, rest))
    })
}

/// The inline runs of one line.
pub fn inlines(line: &str) -> Vec<Inline> {
    let mut out = Vec::new();
    let mut plain = String::new();
    let mut rest = line;
    let mut prev = None;
    while let Some(c) = rest.chars().next() {
        let found = match c {
            '*' if rest.starts_with("**") => {
                emphasis(rest, "**", prev).map(|(t, r)| (Inline::Strong(t.into()), r))
            }
            '*' | '_' => {
                let mark = &rest[..1];
                emphasis(rest, mark, prev).map(|(t, r)| (Inline::Em(t.into()), r))
            }
            '`' => delimited(rest, "`", "`").map(|(t, r)| (Inline::Code(t.into()), r)),
            '[' => delimited(rest, "[", "](").and_then(|(text, after)| {
                let end = after.find(')')?;
                Some((
                    Inline::Link {
                        text: text.into(),
                        url: after[..end].into(),
                    },
                    &after[end + 1..],
                ))
            }),
            _ => None,
        };
        match found {
            Some((inline, after)) => {
                if !plain.is_empty() {
                    out.push(Inline::Text(std::mem::take(&mut plain)));
                }
                out.push(inline);
                rest = after;
                prev = line[..line.len() - rest.len()].chars().next_back();
            }
            None => {
                prev = Some(c);
                plain.push(c);
                rest = &rest[c.len_utf8()..];
            }
        }
    }
    if !plain.is_empty() {
        out.push(Inline::Text(plain));
    }
    out
}

/// A list item's text, and whether the list is numbered.
fn list_item(line: &str) -> Option<(bool, &str)> {
    for bullet in ["- ", "* ", "+ "] {
        if let Some(item) = line.strip_prefix(bullet) {
            return Some((false, item));
        }
    }
    let digits = line.chars().take_while(char::is_ascii_digit).count();
    let item = line[digits..].strip_prefix(". ")?;
    (digits > 0).then_some((true, item))
}

fn cells(line: &str) -> Vec<Vec<Inline>> {
    line.trim()
        .trim_matches('|')
        .split('|')
        .map(|c| inlines(c.trim()))
        .collect()
}

fn is_rule(line: &str) -> bool {
    let t = line.trim();
    t.len() >= 3 && (t.chars().all(|c| c == '-') || t.chars().all(|c| c == '*'))
}

/// The blocks of `source`.
pub fn parse(source: &str) -> Vec<Block> {
    let lines: Vec<&str> = source.lines().collect();
    let mut blocks = Vec::new();
    let mut paragraph: Vec<&str> = Vec::new();
    let flush = |paragraph: &mut Vec<&str>, blocks: &mut Vec<Block>| {
        if !paragraph.is_empty() {
            blocks.push(Block::Paragraph(inlines(&paragraph.join(" "))));
            paragraph.clear();
        }
    };
    let mut i = 0;
    while i < lines.len() {
        let line = lines[i].trim_end();
        let trimmed = line.trim_start();
        if let Some(lang) = trimmed.strip_prefix("```") {
            flush(&mut paragraph, &mut blocks);
            let start = i + 1;
            let mut end = start;
            while end < lines.len() && !lines[end].trim_start().starts_with("```") {
                end += 1;
            }
            blocks.push(Block::Code {
                lang: lang.trim().into(),
                body: lines[start..end].join("\n"),
            });
            i = end + 1;
            continue;
        }
        if trimmed.is_empty() {
            flush(&mut paragraph, &mut blocks);
        } else if is_rule(trimmed) {
            flush(&mut paragraph, &mut blocks);
            blocks.push(Block::Rule);
        } else if let Some(level) =
            (1..=6).find(|&n| trimmed.starts_with(&"#".repeat(n)) && trimmed[n..].starts_with(' '))
        {
            flush(&mut paragraph, &mut blocks);
            blocks.push(Block::Heading(
                level as u8,
                inlines(trimmed[level..].trim()),
            ));
        } else if trimmed.starts_with('>') {
            flush(&mut paragraph, &mut blocks);
            let mut quote = Vec::new();
            while i < lines.len() && lines[i].trim_start().starts_with('>') {
                quote.push(lines[i].trim_start()[1..].trim());
                i += 1;
            }
            blocks.push(Block::Quote(inlines(&quote.join(" "))));
            continue;
        } else if let Some((ordered, _)) = list_item(trimmed) {
            flush(&mut paragraph, &mut blocks);
            let mut items = Vec::new();
            while let Some((o, item)) = lines.get(i).and_then(|l| list_item(l.trim_start())) {
                if o != ordered {
                    break;
                }
                items.push(inlines(item));
                i += 1;
            }
            blocks.push(Block::List { ordered, items });
            continue;
        } else if trimmed.starts_with('|') && lines.get(i + 1).is_some_and(|l| l.contains("---")) {
            flush(&mut paragraph, &mut blocks);
            let header = cells(trimmed);
            i += 2;
            let mut rows = Vec::new();
            while i < lines.len() && lines[i].trim_start().starts_with('|') {
                rows.push(cells(lines[i]));
                i += 1;
            }
            blocks.push(Block::Table { header, rows });
            continue;
        } else {
            paragraph.push(trimmed);
        }
        i += 1;
    }
    flush(&mut paragraph, &mut blocks);
    blocks
}

#[cfg(test)]
mod tests {
    use super::*;

    fn text(s: &str) -> Inline {
        Inline::Text(s.into())
    }

    #[test]
    fn inline_marks_split_into_runs() {
        assert_eq!(
            inlines("a **b** *c* `d` [e](https://f.g) h"),
            vec![
                text("a "),
                Inline::Strong("b".into()),
                text(" "),
                Inline::Em("c".into()),
                text(" "),
                Inline::Code("d".into()),
                text(" "),
                Inline::Link {
                    text: "e".into(),
                    url: "https://f.g".into()
                },
                text(" h"),
            ]
        );
        assert_eq!(inlines("2 * 3 = 6"), vec![text("2 * 3 = 6")]);
    }

    #[test]
    fn emphasis_needs_flanking_marks() {
        assert_eq!(inlines("snake_case_name"), vec![text("snake_case_name")]);
        assert_eq!(inlines("2 * 3 * 4"), vec![text("2 * 3 * 4")]);
        assert_eq!(inlines("a ** b ** c"), vec![text("a ** b ** c")]);
        assert_eq!(
            inlines("an _em_ word"),
            vec![text("an "), Inline::Em("em".into()), text(" word")]
        );
        assert_eq!(inlines("*a * b*"), vec![Inline::Em("a * b".into())]);
    }

    #[test]
    fn blocks_are_read_in_order() {
        let doc = "# Title\n\nOne\ntwo\n\n- a\n- b\n\n1. x\n2. y\n\n> q\n> r\n\n```rust\nfn f() {}\n```\n\n---\n\n| A | B |\n|---|---|\n| 1 | 2 |\n";
        let blocks = parse(doc);
        assert_eq!(blocks[0], Block::Heading(1, vec![text("Title")]));
        assert_eq!(blocks[1], Block::Paragraph(vec![text("One two")]));
        assert_eq!(
            blocks[2],
            Block::List {
                ordered: false,
                items: vec![vec![text("a")], vec![text("b")]]
            }
        );
        assert!(matches!(blocks[3], Block::List { ordered: true, .. }));
        assert_eq!(blocks[4], Block::Quote(vec![text("q r")]));
        assert_eq!(
            blocks[5],
            Block::Code {
                lang: "rust".into(),
                body: "fn f() {}".into()
            }
        );
        assert_eq!(blocks[6], Block::Rule);
        assert_eq!(
            blocks[7],
            Block::Table {
                header: vec![vec![text("A")], vec![text("B")]],
                rows: vec![vec![vec![text("1")], vec![text("2")]]],
            }
        );
        assert_eq!(blocks.len(), 8);
    }

    #[test]
    fn an_unclosed_fence_runs_to_the_end() {
        assert_eq!(
            parse("```\nlet x = 1;"),
            vec![Block::Code {
                lang: String::new(),
                body: "let x = 1;".into()
            }]
        );
    }
}
