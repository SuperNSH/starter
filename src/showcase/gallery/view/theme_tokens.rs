//! The gallery's theme section: every color token as a swatch with its
//! name and its value in the current appearance, then the radius, the type
//! scale and the spacing scale.

use super::*;

/// Every color token the app's theme defines (shadcn's and the app's own),
/// in groups.
pub(super) const TOKENS: [(&str, &[&str]); 5] = [
    (
        "Surfaces",
        &[
            "background",
            "foreground",
            "card",
            "card-foreground",
            "popover",
            "popover-foreground",
            "muted",
            "muted-foreground",
            "border",
            "input",
            "ring",
            "backdrop",
        ],
    ),
    (
        "Actions",
        &[
            "primary",
            "primary-foreground",
            "secondary",
            "secondary-foreground",
            "accent",
            "accent-foreground",
            "destructive",
            "destructive-foreground",
        ],
    ),
    (
        "Status",
        &[
            "success",
            "success-foreground",
            "warning",
            "warning-foreground",
            "info",
            "info-foreground",
            "up",
            "down",
        ],
    ),
    (
        "Charts",
        &["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"],
    ),
    (
        "Sidebar",
        &[
            "sidebar",
            "sidebar-foreground",
            "sidebar-primary",
            "sidebar-primary-foreground",
            "sidebar-accent",
            "sidebar-accent-foreground",
            "sidebar-border",
            "sidebar-ring",
        ],
    ),
];

/// A step of the type scale: the style it sets on a text.
type Size = fn(Text) -> Text;

/// A token group's string key.
pub(super) fn group_key(group: &str) -> &'static str {
    match group {
        "Surfaces" => "gallery.theme.group.surfaces",
        "Actions" => "gallery.theme.group.actions",
        "Status" => "gallery.theme.group.status",
        "Charts" => "gallery.theme.group.charts",
        _ => "gallery.theme.group.sidebar",
    }
}

pub(super) fn token(name: &'static str) -> AdaptiveColor {
    theme().color(name).unwrap_or(AdaptiveColor::TRANSPARENT)
}

/// A token's value now, as hue, saturation and lightness.
pub(super) fn value(name: &'static str) -> String {
    let c = color(token(name));
    format!(
        "{:.0}° {:.0}% {:.0}%",
        c.h * 360.0,
        c.s * 100.0,
        c.l * 100.0
    )
}

fn swatch(name: &'static str) -> impl IntoElement {
    view()
        .flex_row()
        .items_center()
        .gap_2()
        .min_w(px(200.0))
        .flex_1()
        .child(
            view()
                .size(px(32.0))
                .rounded(move || theme().radius)
                .border_1()
                .border_color(move || theme().border)
                .bg(move || token(name)),
        )
        .child(
            view().flex_1().child(text::code(name)).child(
                text(move || value(name))
                    .text_xs()
                    .text_color(move || theme().muted_foreground),
            ),
        )
}

pub(super) fn theme_section() -> impl IntoElement {
    let radius = move || theme().radius.0;
    let scale: [(&str, Size, f32); 6] = [
        ("xs", Text::text_xs, 12.0),
        ("sm", Text::text_sm, 14.0),
        ("base", Text::text_base, 16.0),
        ("lg", Text::text_lg, 18.0),
        ("xl", Text::text_xl, 20.0),
        ("2xl", Text::text_2xl, 24.0),
    ];
    layout::section(
        heading("Theme"),
        view()
            .flex_col()
            .gap_4()
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap_3()
                    .child(text::body(move || {
                        if dark() {
                            tf("gallery.theme.dark_values", &[])
                        } else {
                            tf("gallery.theme.light_values", &[])
                        }
                    }))
                    .child(button::button_with(
                        locale::text("gallery.theme.toggle"),
                        button::ButtonVariant::Outline,
                        button::ButtonSize::Small,
                        false,
                        None,
                        crate::store::appearance::toggle,
                    )),
            )
            .children(TOKENS.iter().map(|(group, names)| {
                view()
                    .gap_2()
                    .child(text::label(locale::text(group_key(group))))
                    .child(
                        view()
                            .flex_row()
                            .flex_wrap()
                            .gap_3()
                            .children(names.iter().map(|name| swatch(name))),
                    )
            }))
            .child(text::label(locale::text("gallery.theme.radius")))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_3()
                    .children([0.0_f32, 0.5, 1.0, 2.0].map(move |k| {
                        view()
                            .items_center()
                            .gap_1()
                            .child(
                                view()
                                    .size(px(48.0))
                                    .rounded(move || px(radius() * k))
                                    .bg(move || theme().secondary)
                                    .border_1()
                                    .border_color(move || theme().border),
                            )
                            .child(text::muted(move || format!("{} pt", radius() * k)))
                    })),
            )
            .child(text::label(locale::text("gallery.theme.type_scale")))
            .child(view().gap_1().children(scale.map(|(name, size, pt)| {
                size(text(format!("{name} · {pt} pt · The quick brown fox")))
                    .text_color(move || theme().foreground)
            })))
            .child(text::label(locale::text("gallery.theme.spacing")))
            .child(
                view()
                    .gap_1()
                    .children([4.0_f32, 8.0, 12.0, 16.0, 24.0, 32.0].map(|pt| {
                        view()
                            .flex_row()
                            .items_center()
                            .gap_2()
                            .child(
                                view()
                                    .w(px(pt * 4.0))
                                    .h(px(8.0))
                                    .rounded_full()
                                    .bg(move || theme().primary),
                            )
                            .child(text::muted(format!("{pt} pt")))
                    })),
            ),
    )
}
