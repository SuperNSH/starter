//! A theme color browser: the tokens in a tree by category, filtered by
//! a search, the chosen one shown large with its value and a copy.

use super::theme_tokens::{TOKENS, group_key, token, value};
use super::*;

/// The categories and their tokens that match `query` (a category's own
/// name matching keeps all of it).
pub(super) fn filtered(query: &str) -> Vec<(&'static str, Vec<&'static str>)> {
    let query = query.trim().to_lowercase();
    TOKENS
        .iter()
        .filter_map(|(category, names)| {
            let all = category.to_lowercase().contains(&query);
            let names: Vec<&'static str> = names
                .iter()
                .copied()
                .filter(|name| all || name.contains(&query))
                .collect();
            (!names.is_empty()).then_some((*category, names))
        })
        .collect()
}

fn categories() -> Vec<SharedString> {
    TOKENS.iter().map(|(c, _)| SharedString::from(*c)).collect()
}

pub(super) fn theme_colors_section() -> impl IntoElement {
    let query = signal(String::new());
    let expanded = signal(vec![SharedString::from("Actions")]);
    let selected = signal(SharedString::from("primary"));
    let chosen = move || {
        let picked = selected.get();
        TOKENS
            .iter()
            .flat_map(|(_, names)| names.iter().copied())
            .find(|name| *name == picked.as_ref())
    };
    let browser = dynamic(move || {
        locale::app_locale();
        let items = query.with(|q| filtered(q));
        tree::tree_of(
            items
                .into_iter()
                .map(|(category, names)| {
                    tree::tree_row(
                        category,
                        tr(group_key(category)),
                        names
                            .into_iter()
                            .map(|name| tree::tree_row(name, name, vec![]))
                            .collect(),
                    )
                })
                .collect(),
            expanded,
            selected,
        )
    });
    layout::section(
        heading("Theme colors"),
        view()
            .flex_col()
            .gap_3()
            .child(
                field::text_field(query, "")
                    .placeholder(locale::text("gallery.colors.search"))
                    .test_id("theme-color-search"),
            )
            .child(
                view()
                    .flex_row()
                    .gap_2()
                    .child(button::button_with(
                        locale::text("gallery.colors.expand_all"),
                        button::ButtonVariant::Outline,
                        button::ButtonSize::Small,
                        false,
                        None,
                        move || expanded.set(categories()),
                    ))
                    .child(button::button_with(
                        locale::text("gallery.colors.collapse_all"),
                        button::ButtonVariant::Outline,
                        button::ButtonSize::Small,
                        false,
                        None,
                        move || expanded.set(Vec::new()),
                    )),
            )
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_4()
                    .child(
                        view()
                            .flex_1()
                            .min_w(px(200.0))
                            .max_h(px(320.0))
                            .child(scroll().child(browser)),
                    )
                    .child(
                        layout::card().flex_1().min_w(px(200.0)).child(
                            when(
                                move || chosen().is_some(),
                                move || {
                                    let name = move || chosen().unwrap_or("background");
                                    view()
                                        .gap_2()
                                        .child(
                                            view()
                                                .h(px(72.0))
                                                .rounded(move || theme().radius)
                                                .border_1()
                                                .border_color(move || theme().border)
                                                .bg(move || token(name())),
                                        )
                                        .child(text::code(move || name().to_owned()))
                                        .child(text::muted(move || value(name())))
                                        .child(button::button_with(
                                            locale::text("gallery.colors.copy_name"),
                                            button::ButtonVariant::Outline,
                                            button::ButtonSize::Small,
                                            false,
                                            Some("Copy name"),
                                            move || {
                                                drop(set_clipboard(name().to_owned()));
                                                let args = [("name", name().to_owned())];
                                                toast::notify(tf("gallery.colors.copied", &args));
                                            },
                                        ))
                                },
                            )
                            .otherwise(|| text::muted(locale::text("gallery.colors.choose"))),
                        ),
                    ),
            )
            .child(text::muted(move || {
                let shown: usize = query.with(|q| filtered(q).iter().map(|(_, n)| n.len()).sum());
                let args = [
                    ("n", shown.to_string()),
                    ("name", selected.get().to_string()),
                ];
                tf("gallery.colors.count", &args)
            })),
    )
}

#[cfg(test)]
mod tests {
    use super::filtered;

    #[test]
    fn the_search_keeps_matching_tokens_under_their_category() {
        let charts = filtered("chart");
        assert_eq!(charts.len(), 1);
        assert_eq!(charts[0].1.len(), 5);
        let fg = filtered("primary-fore");
        assert_eq!(
            fg,
            [
                ("Actions", vec!["primary-foreground"]),
                ("Sidebar", vec!["sidebar-primary-foreground"])
            ]
        );
        assert!(filtered("nothing").is_empty());
    }
}
