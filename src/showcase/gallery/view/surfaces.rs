//! The gallery's surface sections: overlays, data views, surfaces and
//! links.

use super::*;

pub(super) fn overlays_section(
    open_dialog: Signal<bool>,
    open_sheet: Signal<bool>,
    open_form_sheet: Signal<bool>,
    open_full_dialog: Signal<bool>,
    deletable: Signal<bool>,
) -> impl IntoElement {
    let popover_open = signal(false);
    let show_hidden = signal(true);
    layout::section(
        heading("Overlays"),
        view()
            .flex_col()
            .gap_4()
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_2()
                    .child(relabeled(move || {
                        popups::dropdown_menu(
                            tr("gallery.surfaces.actions"),
                            [
                                popups::menu_entry(tr("gallery.surfaces.rename"), || ())
                                    .into_element(),
                                popups::menu_entry(tr("gallery.surfaces.duplicate"), || ())
                                    .into_element(),
                                popups::checkable_menu_entry(
                                    tr("gallery.surfaces.show_hidden"),
                                    show_hidden,
                                    move |next| show_hidden.set(next),
                                )
                                .into_element(),
                                popups::submenu_of(
                                    tr("gallery.surfaces.move_to"),
                                    [
                                        popups::SubmenuEntry {
                                            label: tr("gallery.surfaces.projects"),
                                            on_select: || {},
                                            destructive: false,
                                        },
                                        popups::SubmenuEntry {
                                            label: tr("gallery.surfaces.archive"),
                                            on_select: || {},
                                            destructive: false,
                                        },
                                    ],
                                )
                                .into_element(),
                                popups::menu_divider().into_element(),
                                popups::destructive_menu_entry(
                                    tr("gallery.surfaces.delete_menu"),
                                    || (),
                                )
                                .into_element(),
                            ],
                        )
                    }))
                    .child(button::button_with(
                        locale::text("gallery.surfaces.filters_sheet"),
                        button::ButtonVariant::Outline,
                        button::ButtonSize::Medium,
                        false,
                        None,
                        move || open_sheet.set(true),
                    ))
                    .child(button::button_with(
                        locale::text("gallery.surfaces.delete_draft"),
                        button::ButtonVariant::Danger,
                        button::ButtonSize::Medium,
                        move || !deletable.get(),
                        Some("Delete draft…"),
                        move || {
                            dialog::confirm_destructive(
                                tr("gallery.page.draft.title"),
                                tr("gallery.surfaces.cannot_undo"),
                                tr("gallery.page.delete"),
                                move |confirmed| {
                                    if confirmed {
                                        toast::notify(tf("gallery.surfaces.draft_deleted", &[]));
                                    }
                                },
                            )
                        },
                    ))
                    .child(
                        button::button_with(
                            locale::text("gallery.surfaces.notify"),
                            button::ButtonVariant::Primary,
                            button::ButtonSize::Medium,
                            false,
                            Some("Notify"),
                            || toast::notify(tf("gallery.surfaces.copied", &[])),
                        )
                        .into_element(),
                    ),
            )
            // Triggers hug their labels in one wrapping row; alone in the
            // column each stretched to the full width.
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap_2()
                    .child(popups::popover_of(
                        button::button_with(
                            locale::text("gallery.surfaces.details"),
                            button::ButtonVariant::Outline,
                            button::ButtonSize::Medium,
                            false,
                            None,
                            move || popover_open.set(!popover_open.get()),
                        ),
                        view()
                            .w(px(220.0))
                            .flex_col()
                            .gap_1()
                            .child(text::body(locale::text("gallery.surfaces.shipped")))
                            .child(text::muted(locale::text("gallery.surfaces.popover_note"))),
                        move |open| popover_open.set(open),
                    ))
                    .child(
                        view()
                            .tooltip(popups::tooltip_of(locale::text(
                                "gallery.surfaces.help_tip",
                            )))
                            .child(button::icon_button("?", "Help", || ())),
                    )
                    .child(popups::hover_card_of(
                        button::button_with(
                            locale::text("gallery.surfaces.hover_me"),
                            button::ButtonVariant::Ghost,
                            button::ButtonSize::Medium,
                            false,
                            None,
                            || (),
                        ),
                        view()
                            .w(px(200.0))
                            .child(text::body("Ada Lovelace"))
                            .child(text::muted(locale::text("gallery.surfaces.ada_note"))),
                    )),
            )
            // Commands on the object under the pointer or finger: right
            // click on the desktops, a held finger on touch screens.
            .child(popups::context_menu_of(
                layout::card().child(text::body(locale::text("gallery.surfaces.context_note"))),
                [
                    popups::menu_entry(locale::text("gallery.surfaces.duplicate_card"), || ())
                        .into_element(),
                    popups::menu_divider().into_element(),
                    popups::destructive_menu_entry(
                        locale::text("gallery.surfaces.delete_card"),
                        || (),
                    )
                    .into_element(),
                ],
            ))
            .child(relabeled(|| {
                command::command_palette(
                    vec![
                        command::command_entry("open.gallery", tr("gallery.surfaces.cmd.open")),
                        command::command_entry("toggle.dark", tr("gallery.surfaces.cmd.dark")),
                        command::command_entry("copy.id", tr("gallery.surfaces.cmd.copy_id")),
                    ],
                    tr("gallery.surfaces.cmd.placeholder"),
                    false,
                    move |_| toast::notify(tf("gallery.surfaces.cmd.run", &[])),
                )
            }))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_2()
                    .child(button::button_with(
                        locale::text("gallery.surfaces.open_dialog"),
                        button::ButtonVariant::Outline,
                        button::ButtonSize::Small,
                        false,
                        None,
                        move || open_dialog.set(true),
                    ))
                    .child(button::button_with(
                        locale::text("gallery.surfaces.open_page_sheet"),
                        button::ButtonVariant::Outline,
                        button::ButtonSize::Small,
                        false,
                        None,
                        move || open_form_sheet.set(true),
                    ))
                    .child(button::button_with(
                        locale::text("gallery.surfaces.open_full_dialog"),
                        button::ButtonVariant::Outline,
                        button::ButtonSize::Small,
                        false,
                        None,
                        move || open_full_dialog.set(true),
                    )),
            ),
    )
}

pub(super) fn data_section() -> impl IntoElement {
    let page = signal(2_u32);
    let expanded = signal(vec![SharedString::from("src")]);
    let selected = signal(SharedString::from("src/ui"));
    layout::section(
        heading("Data views"),
        view()
            .flex_col()
            .gap_4()
            .child(relabeled(|| {
                let header = [
                    tr("gallery.surfaces.invoice"),
                    tr("gallery.surfaces.status"),
                    tr("gallery.surfaces.total"),
                ];
                let rows = [
                    vec!["INV001".into(), "Paid".into(), "$120.00".into()],
                    vec!["INV002".into(), "Due".into(), "$80.50".into()],
                ];
                table::table_of(&header, &rows).into_element()
            }))
            .child(relabeled(|| {
                table::data_table_of(
                    vec![
                        table::column("symbol", tr("gallery.surfaces.symbol"), 120.0),
                        table::column("last", tr("gallery.surfaces.last"), 90.0),
                        table::column("change", tr("gallery.surfaces.change"), 90.0),
                    ],
                    nsh_base::DataTableRows::new(2)
                        .texts("symbol", ["AAPL", "MSFT"])
                        .numbers("last", [231.5, 412.0])
                        .numbers("change", [1.2, -0.4]),
                )
                .h(px(160.0))
            }))
            .child(tree::tree_of(
                vec![tree::tree_row(
                    "src",
                    "src",
                    vec![
                        tree::tree_row("src/ui", "ui", vec![]),
                        tree::tree_row("src/shell.rs", "shell.rs", vec![]),
                    ],
                )],
                expanded,
                selected,
            ))
            .child(pagination::pagination_of(page, 12))
            .child(text::muted(move || {
                tf("gallery.surfaces.page", &[("n", page.get().to_string())])
            })),
    )
}

pub(super) fn surfaces_section() -> impl IntoElement {
    let open_details = signal(true);
    let accordion = signal(vec![SharedString::from("billing")]);
    let page = signal(0_u32);
    let sizes = signal(Vec::new());
    let row_sizes = signal(Vec::new());
    let layout_signal = signal(DockAreaLayout::new(
        DockLayout::h_split()
            .child(DockLayout::tabs().panel("files"), Some(px(200.0)))
            .child(DockLayout::tabs().panel("editor"), None),
    ));
    layout::section(
        heading("Surfaces"),
        view()
            .flex_col()
            .gap_4()
            .child(layout::card().child(text::body(locale::text("gallery.surfaces.card"))))
            .child(collapse::collapsible_section(
                locale::text("gallery.surfaces.details"),
                open_details,
                view()
                    .flex_col()
                    .gap_1()
                    .child(text::body(locale::text("gallery.surfaces.reveal")))
                    .child(text::muted(locale::text("gallery.surfaces.reveal_note"))),
            ))
            .child(relabeled(move || {
                let entries = [
                    collapse::AccordionEntry {
                        id: "shipping",
                        title: tr("gallery.stepper.shipping"),
                        content: tr("gallery.surfaces.shipping_note").into(),
                    },
                    collapse::AccordionEntry {
                        id: "billing",
                        title: tr("gallery.surfaces.billing"),
                        content: tr("gallery.surfaces.billing_note").into(),
                    },
                ];
                collapse::accordion_of(&entries, accordion, false).into_element()
            }))
            .child(
                carousel::carousel_of(
                    "Gallery",
                    vec![
                        text::body(locale::text("gallery.surfaces.slide1")).into_element(),
                        text::body(locale::text("gallery.surfaces.slide2")).into_element(),
                        text::body(locale::text("gallery.surfaces.slide3")).into_element(),
                    ],
                    page,
                )
                .h(px(120.0)),
            )
            .child(
                resizable::v_resizable_panels(
                    vec![
                        text::body(locale::text("gallery.surfaces.top_pane")).into_element(),
                        text::muted(locale::text("gallery.surfaces.drag")).into_element(),
                    ],
                    sizes,
                )
                .h(px(140.0)),
            )
            .child(
                resizable::h_resizable_panels(
                    vec![
                        text::body(locale::text("gallery.surfaces.leading_pane")).into_element(),
                        text::muted(locale::text("gallery.surfaces.drag")).into_element(),
                    ],
                    row_sizes,
                )
                .h(px(120.0)),
            )
            .child(relabeled(move || {
                dock::dock_workspace(
                    vec![
                        dock::DockPanelSpec {
                            key: "files",
                            title: tr("gallery.surfaces.files"),
                            content: "main.rs".into(),
                        },
                        dock::DockPanelSpec {
                            key: "editor",
                            title: tr("gallery.surfaces.editor"),
                            content: tr("gallery.surfaces.workspace").into(),
                        },
                    ],
                    layout_signal,
                )
                .h(px(220.0))
                .rounded_lg()
                .border_1()
                .border_color(move || theme().border)
                .overflow_hidden()
            }))
            .child(field::field(
                locale::text("gallery.surfaces.notes"),
                editor::editor_of(
                    "Notes",
                    signal(SharedString::from("fn main() {}\n")),
                    "rust",
                ),
            ))
            .child(editor::rich_editor_of(
                serde_json::json!({
                    "type": "doc",
                    "content": [
                        { "type": "paragraph", "content": [
                            { "type": "text", "text": "Write something. " },
                            { "type": "text", "marks": [{ "type": "bold" }], "text": "Bold works." }
                        ]}
                    ]
                }),
                "Write something…",
            ))
            .child(editor::diff_view_of(
                "fn main() {}\n".into(),
                "fn main() {\n    println!(\"hi\");\n}\n".into(),
            ))
            .child(editor::markdown_of(
                "# Notes\n\nA **document** with `code`, rendered natively.".to_owned(),
            )),
    )
}

pub(super) fn link_section() -> impl IntoElement {
    let rail = element_ref();
    layout::section(
        heading("Link and scroll bar"),
        view()
            .flex_col()
            .gap_4()
            .child(link::link_out(
                "https://nsh.dev",
                locale::text("gallery.surfaces.docs_link"),
            ))
            .child(
                view()
                    .relative()
                    .h(px(120.0))
                    .child(
                        scroll().flex_1().scrollbar(false).element_ref(&rail).child(
                            view()
                                .flex_col()
                                .gap_1()
                                .p_3()
                                .children((1..=30).map(|line| {
                                    text::body(move || {
                                        tf("gallery.surfaces.line", &[("n", line.to_string())])
                                    })
                                })),
                        ),
                    )
                    .child(
                        view()
                            .absolute()
                            .top_0()
                            .right_0()
                            .bottom_0()
                            .child(crate::ui::scrollbar::scrollbar_for(rail, "Content")),
                    ),
            ),
    )
}
