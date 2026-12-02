//! Input groups and a wizard stepper: fields with prefix and suffix
//! add-ons (text, an icon, a key, a button) and a step indicator that
//! walks forward and back, laid out across or down.

use super::*;

/// A field with `prefix` and `suffix` add-ons in one frame.
fn input_group(
    prefix: Option<AnyElement>,
    input: Input,
    suffix: Option<AnyElement>,
) -> impl IntoElement {
    let addon = |content: AnyElement| {
        view()
            .px_3()
            .self_stretch()
            .justify_center()
            .bg(move || theme().muted)
            .child(content)
    };
    view()
        .flex_row()
        .items_center()
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().input)
        .bg(move || theme().background)
        .overflow_hidden()
        .children(prefix.map(addon))
        .child(input.flex_1().border_none().rounded(px(0.0)))
        .children(suffix.map(addon))
}

fn addon_text(label: &'static str) -> AnyElement {
    text::muted(label).into_element()
}

pub(super) fn input_groups_section() -> impl IntoElement {
    let site = signal("nsh.dev".to_owned());
    let amount = signal("12.50".to_owned());
    let query = signal(String::new());
    let secret = signal("hunter2".to_owned());
    let shown = signal(false);
    let copied = signal(0_u32);
    let step = signal(1_usize);
    layout::section(
        "Input groups and steps",
        view()
            .flex_col()
            .gap_3()
            .child(text::label("Input group"))
            .child(input_group(
                Some(addon_text("https://")),
                field::text_field(site, "example.com").test_id("group-site"),
                Some(addon_text(".com")),
            ))
            .child(input_group(
                Some(addon_text("$")),
                field::numeric_field(amount, "0.00"),
                Some(addon_text("USD")),
            ))
            .child(input_group(
                Some(text::muted("⌕").into_element()),
                field::text_field(query, "Search…"),
                Some(super::keys_tags::kbd("cmd-k", true).into_element()),
            ))
            .child(input_group(
                None,
                field::text_field_frame("Password")
                    .value(move || secret.get())
                    .on_change(move |t: &str| secret.set(t.to_owned()))
                    .masked(move || !shown.get()),
                Some(
                    button::button_with(
                        move || if shown.get() { "Hide" } else { "Show" },
                        button::ButtonVariant::Ghost,
                        button::ButtonSize::Small,
                        false,
                        Some("Show or hide the password"),
                        move || shown.update(|s| *s = !*s),
                    )
                    .into_element(),
                ),
            ))
            .child(input_group(
                Some(addon_text("API key")),
                field::text_field_frame("Key")
                    .value(|| "nsh_live_3f9a".to_owned())
                    .readonly(true),
                Some(
                    button::button_with(
                        "Copy",
                        button::ButtonVariant::Ghost,
                        button::ButtonSize::Small,
                        false,
                        Some("Copy the key"),
                        move || copied.update(|n| *n += 1),
                    )
                    .into_element(),
                ),
            ))
            .child(text::muted(move || {
                format!(
                    "https://{}.com · ${} · copied {}× · password {}",
                    site.get(),
                    amount.get(),
                    copied.get(),
                    if shown.get() { "shown" } else { "hidden" }
                )
            }))
            .child(text::label("Stepper"))
            .child(super::stepper::stepper(step, false))
            .child(super::stepper::stepper(step, true)),
    )
}
