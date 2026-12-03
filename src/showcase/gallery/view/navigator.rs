use std::rc::Rc;

use super::*;

pub(super) struct Entry {
    pub title: &'static str,
    pub words: &'static str,
    pub build: Rc<dyn Fn() -> AnyElement>,
}

pub(super) fn entry<E: IntoElement>(
    title: &'static str,
    words: &'static str,
    build: impl Fn() -> E + 'static,
) -> Entry {
    Entry {
        title,
        words,
        build: Rc::new(move || build().into_element()),
    }
}

pub(super) fn matches(query: &str, title: &str, words: &str) -> bool {
    let haystack = format!("{title} {words}").to_lowercase();
    query
        .split_whitespace()
        .all(|word| haystack.contains(&word.to_lowercase()))
}

fn slug(title: &str) -> String {
    title
        .to_lowercase()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join("-")
}

pub(super) fn section_title(title: &str) -> String {
    locale::app_locale();
    let key = format!("gallery.nav.section.{}", slug(title).replace('-', "_"));
    t!(key.as_str()).into_owned()
}

fn chip(title: &'static str, target: ElementRef) -> impl IntoElement {
    button::button_with(
        move || section_title(title),
        button::ButtonVariant::Outline,
        button::ButtonSize::Small,
        false,
        None,
        move || {
            target.reveal(
                RevealOptions::default()
                    .vertical(ScrollAlignment::Start)
                    .animated(!reduce_motion()),
            )
        },
    )
}

pub(super) fn navigated(entries: Vec<Entry>) -> impl IntoElement {
    let query = signal(String::new());
    let targets: Vec<ElementRef> = entries.iter().map(|_| element_ref()).collect();
    let entries = Rc::new(entries);
    let shown = move |at: usize, entries: &[Entry]| {
        let entry = &entries[at];
        let words = format!("{} {}", section_title(entry.title), entry.words);
        query.with(|q| matches(q, entry.title, &words))
    };
    let chips = {
        let entries = entries.clone();
        let targets = targets.clone();
        dynamic(move || {
            (0..entries.len())
                .filter(|at| shown(*at, &entries))
                .map(|at| chip(entries[at].title, targets[at]).into_element())
                .collect::<Vec<_>>()
        })
    };
    let none_match = {
        let entries = entries.clone();
        move || !(0..entries.len()).any(|at| shown(at, &entries))
    };
    view()
        .flex_col()
        .gap_6()
        .child(
            view()
                .flex_col()
                .gap_2()
                .child(
                    field::text_field(query, "")
                        .placeholder(locale::text("gallery.nav.search.placeholder"))
                        .test_id("gallery-search")
                        .label("Search sections"),
                )
                .child(
                    scroll()
                        .horizontal()
                        .test_id("gallery-chips")
                        .child(view().flex_row().gap_2().py_1().child(chips)),
                )
                .child(when(none_match, move || {
                    view()
                        .items_center()
                        .gap_2()
                        .py_6()
                        .child(text::section_title(locale::text("gallery.nav.search.none")))
                        .child(text::muted(locale::text("gallery.nav.search.none_hint")))
                        .child(button::button_with(
                            locale::text("gallery.nav.search.clear"),
                            button::ButtonVariant::Outline,
                            button::ButtonSize::Small,
                            false,
                            None,
                            move || query.set(String::new()),
                        ))
                })),
        )
        .children((0..entries.len()).map(move |at| {
            let entries = entries.clone();
            let target = targets[at];
            let build = entries[at].build.clone();
            let id = format!("gallery-section-{}", slug(entries[at].title));
            when(
                move || shown(at, &entries),
                move || {
                    view()
                        .flex_col()
                        .test_id(&id)
                        .element_ref(&target)
                        .child(build())
                },
            )
        }))
}

#[cfg(test)]
mod tests {
    use super::matches;

    #[test]
    fn every_query_word_must_match_the_title_or_words() {
        assert!(matches("", "Charts", "candlestick radar"));
        assert!(matches("CANDLE", "Charts", "candlestick radar"));
        assert!(matches("chart radar", "Charts", "candlestick radar"));
        assert!(!matches("chart pie", "Charts", "candlestick radar"));
        assert!(!matches("kbd", "Charts", "candlestick radar"));
    }
}
