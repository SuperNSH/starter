//! More pickers: a combobox that takes at most three choices, and a
//! select whose items sit under group headers.

use super::*;

const LIMIT: usize = 3;

/// `next` held to the first `limit` choices, keeping the earlier ones.
pub(super) fn limited(next: &[SharedString], limit: usize) -> Vec<SharedString> {
    next.iter().take(limit).cloned().collect()
}

/// A combobox of several choices that keeps at most [`LIMIT`]: a choice
/// past it is dropped as the change comes in.
fn limited_combobox(value: Signal<Vec<SharedString>>) -> impl IntoElement {
    nsh_base::combobox()
        .items(vec![
            select::choice("next", "Next.js"),
            select::choice("svelte", "SvelteKit"),
            select::choice("nuxt", "Nuxt.js"),
            select::choice("remix", "Remix"),
            select::choice("astro", "Astro"),
        ])
        .multiple(true)
        .value(move || Some(value.get()))
        .on_change(move |next: &Vec<SharedString>| value.set(limited(next, LIMIT)))
        .accessibility_label("Frameworks")
        .placeholder(|| SharedString::from("Select frameworks…"))
        .offset(px(4.0))
        .popup_style(popups::popup_surface)
        .backdrop_style(popups::popup_backdrop)
        .item_class(
            "rounded-md px-2 py-1.5 text-sm focus:bg-accent selected:font-medium disabled:opacity-50",
        )
        .input_style(|s| {
            s.min_h(px(36.0))
                .px_3()
                .text_sm()
                .text_color(move || theme().foreground)
        })
        .min_h(px(36.0))
        .px_3()
        .w_full()
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().input)
        .bg(move || theme().background)
        .focus(|s| {
            s.border_color(move || theme().ring)
                .outline(px(2.0))
                .outline_offset(px(2.0))
                .outline_color(move || theme().ring)
        })
}

pub(super) fn pickers_more_section() -> impl IntoElement {
    let frameworks = signal(vec![SharedString::from("astro")]);
    let food = signal(None::<SharedString>);
    layout::section(
        "More pickers",
        view()
            .flex_col()
            .gap_4()
            .child(field::field(
                "Frameworks (up to 3)",
                limited_combobox(frameworks),
            ))
            .child(text::muted(move || {
                let picked = frameworks.get();
                format!(
                    "{} of {LIMIT} chosen: {}{}",
                    picked.len(),
                    picked.join(", "),
                    if picked.len() == LIMIT {
                        " · limit reached"
                    } else {
                        ""
                    }
                )
            }))
            .child(field::field(
                "Groceries",
                select::select_field(
                    "Groceries",
                    vec![
                        select::choice("apples", "Apples").group("Fruits"),
                        select::choice("bananas", "Bananas").group("Fruits"),
                        select::choice("cherries", "Cherries").group("Fruits"),
                        select::choice("carrots", "Carrots").group("Vegetables"),
                        select::choice("broccoli", "Broccoli").group("Vegetables"),
                        select::choice("tea", "Tea").group("Beverages"),
                        select::choice("coffee", "Coffee").group("Beverages"),
                    ],
                    food,
                    "Pick one",
                ),
            ))
            .child(text::muted(move || {
                format!("Groceries: {}", food.get().unwrap_or_else(|| "none".into()))
            })),
    )
}

#[cfg(test)]
mod tests {
    use super::limited;
    use nsh_core::prelude::SharedString;

    #[test]
    fn choices_past_the_limit_are_dropped() {
        let picked = ["a", "b", "c", "d"].map(SharedString::from);
        assert_eq!(limited(&picked, 3), ["a", "b", "c"].map(SharedString::from));
        assert_eq!(limited(&picked[..2], 3), ["a", "b"].map(SharedString::from));
    }
}
