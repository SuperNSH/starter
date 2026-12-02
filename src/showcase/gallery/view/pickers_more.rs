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
        .placeholder(|| SharedString::from(tf("gallery.pickers.frameworks_placeholder", &[])))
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
        heading("More pickers"),
        view()
            .flex_col()
            .gap_4()
            .child(field::field(
                locale::text("gallery.pickers.frameworks"),
                limited_combobox(frameworks),
            ))
            .child(text::muted(move || {
                let picked = frameworks.get();
                let args = [
                    ("n", picked.len().to_string()),
                    ("limit", LIMIT.to_string()),
                    ("picked", picked.join(", ")),
                ];
                let chosen = tf("gallery.pickers.chosen", &args);
                if picked.len() == LIMIT {
                    format!("{chosen}{}", tf("gallery.pickers.limit_reached", &[]))
                } else {
                    chosen
                }
            }))
            .child(field::field(
                locale::text("gallery.pickers.groceries"),
                relabeled(move || {
                    let fruits = tr("gallery.pickers.group.fruits");
                    let vegetables = tr("gallery.pickers.group.vegetables");
                    let beverages = tr("gallery.pickers.group.beverages");
                    let item = |value, key| select::choice(value, tr(key));
                    select::select_field(
                        "Groceries",
                        vec![
                            item("apples", "gallery.pickers.apples").group(fruits),
                            item("bananas", "gallery.pickers.bananas").group(fruits),
                            item("cherries", "gallery.pickers.cherries").group(fruits),
                            item("carrots", "gallery.pickers.carrots").group(vegetables),
                            item("broccoli", "gallery.pickers.broccoli").group(vegetables),
                            item("tea", "gallery.pickers.tea").group(beverages),
                            item("coffee", "gallery.pickers.coffee").group(beverages),
                        ],
                        food,
                        tr("gallery.pickers.pick_one"),
                    )
                }),
            ))
            .child(text::muted(move || {
                let picked = food.get().map(|f| f.to_string());
                let picked = picked.unwrap_or_else(|| tf("gallery.pickers.none", &[]));
                tf("gallery.pickers.groceries_picked", &[("picked", picked)])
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
