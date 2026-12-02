//! A file tree driven from the keyboard and a bordered table with a
//! striped body, a footer total and a caption.

use nsh_base::{
    table, table_body, table_caption, table_cell, table_footer, table_head, table_header, table_row,
};

use super::*;

const INVOICES: [(&str, &str, &str, &str); 5] = [
    ("INV001", "Paid", "Credit card", "$250.00"),
    ("INV002", "Pending", "PayPal", "$150.00"),
    ("INV003", "Unpaid", "Bank transfer", "$350.00"),
    ("INV004", "Paid", "Credit card", "$450.00"),
    ("INV005", "Paid", "PayPal", "$550.00"),
];

fn cell(value: impl IntoReactive<SharedString>, strong: bool) -> impl IntoElement {
    table_cell().flex_1().px_3().py_2().child(
        text(value)
            .text_sm()
            .font_weight(if strong {
                FontWeight::SEMIBOLD
            } else {
                FontWeight::NORMAL
            })
            .text_color(move || theme().card_foreground),
    )
}

fn invoices_table() -> impl IntoElement {
    table()
        .accessibility_label("Invoices")
        .w_full()
        .flex_col()
        .child(
            view()
                .rounded(move || theme().radius)
                .border_1()
                .border_color(move || theme().border)
                .bg(move || theme().card)
                .overflow_hidden()
                .child(
                    table_header().bg(move || theme().muted).child(
                        table_row().children(
                            [
                                "gallery.surfaces.invoice",
                                "gallery.surfaces.status",
                                "gallery.tables.method",
                                "gallery.tables.amount",
                            ]
                            .map(|title| {
                                table_head().flex_1().px_3().py_2().child(
                                    text(locale::text(title))
                                        .text_xs()
                                        .font_weight(FontWeight::MEDIUM)
                                        .text_color(move || theme().muted_foreground),
                                )
                            }),
                        ),
                    ),
                )
                .child(table_body().children(INVOICES.iter().enumerate().map(
                    |(at, (id, status, method, amount))| {
                        table_row()
                            .border_t_1()
                            .border_color(move || theme().border)
                            .bg(move || {
                                if at % 2 == 1 {
                                    theme().muted.opacity(0.5)
                                } else {
                                    theme().card
                                }
                            })
                            .child(cell(*id, true))
                            .child(cell(*status, false))
                            .child(cell(*method, false))
                            .child(cell(*amount, false))
                    },
                )))
                .child(
                    table_footer()
                        .border_t_1()
                        .border_color(move || theme().border)
                        .bg(move || theme().muted)
                        .child(
                            table_row()
                                .child(cell(locale::text("gallery.surfaces.total"), true))
                                .child(cell("", false))
                                .child(cell("", false))
                                .child(cell("$1,750.00", true)),
                        ),
                ),
        )
        .child(
            table_caption()
                .pt_2()
                .items_center()
                .child(text::muted(locale::text("gallery.tables.caption"))),
        )
}

pub(super) fn tables_more_section() -> impl IntoElement {
    let expanded = signal(vec![
        SharedString::from("src"),
        SharedString::from("src/gallery"),
    ]);
    let selected = signal(SharedString::from("src/main.rs"));
    layout::section(
        heading("Trees and tables"),
        view()
            .flex_col()
            .gap_3()
            .child(text::muted(locale::text("gallery.tables.tree_hint")))
            .child(tree::tree_of(
                vec![
                    tree::tree_row(
                        "src",
                        "src",
                        vec![
                            tree::tree_row("src/main.rs", "main.rs", vec![]),
                            tree::tree_row(
                                "src/gallery",
                                "gallery",
                                vec![
                                    tree::tree_row("src/gallery/page.rs", "page.rs", vec![]),
                                    tree::tree_row(
                                        "src/gallery/registry.rs",
                                        "registry.rs",
                                        vec![],
                                    ),
                                ],
                            ),
                            tree::tree_row(
                                "src/tables",
                                "tables",
                                vec![
                                    tree::tree_row("src/tables/list.rs", "list.rs", vec![]),
                                    tree::tree_row("src/tables/tree.rs", "tree.rs", vec![]),
                                ],
                            ),
                        ],
                    ),
                    tree::tree_row("Cargo.toml", "Cargo.toml", vec![]),
                ],
                expanded,
                selected,
            ))
            .child(text::muted(move || {
                let args = [
                    ("item", selected.get().to_string()),
                    ("n", expanded.with(Vec::len).to_string()),
                ];
                tf("gallery.tables.selected", &args)
            }))
            .child(invoices_table()),
    )
}
