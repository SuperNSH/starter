use nsh_base::{TreeEntry, TreeItem, theme, tree};
use nsh_core::prelude::*;
use rust_i18n::t;

use super::{heading, note};
use crate::store::locale;

fn file(path: &str) -> TreeItem {
    let name = path.rsplit('/').next().unwrap_or(path);
    TreeItem::new(path.to_owned(), name.to_owned())
}

fn workspace() -> Vec<TreeItem> {
    vec![
        TreeItem::new("src", "src").children([
            TreeItem::new("src/ui", "ui").children([
                file("src/ui/button.rs"),
                file("src/ui/card.rs"),
                file("src/ui/theme.rs"),
            ]),
            TreeItem::new("src/features", "features")
                .children([file("src/features/lists.rs"), file("src/features/forms.rs")]),
            file("src/lib.rs"),
        ]),
        TreeItem::new("docs", "docs")
            .children([file("docs/architecture.md"), file("docs/coverage.md")]),
        file("README.md"),
    ]
}

fn workspace_row(entry: TreeEntry, expanded: Signal<Vec<SharedString>>) -> impl IntoElement {
    let id = entry.id;
    let label = entry.label;
    let folder = entry.folder;
    let depth = entry.depth;
    view()
        .flex_row()
        .items_center()
        .flex_1()
        .child(view().w(px(depth as f32 * 16.0)))
        .child(when(
            move || folder,
            move || {
                let id = id.clone();
                let open = move || expanded.get().iter().any(|e| e == &id);
                text(move || if open() { "▾" } else { "▸" })
                    .text_xs()
                    .w(px(14.0))
                    .text_center()
                    .text_color(move || theme().muted_foreground)
            },
        ))
        .child(when(
            move || !folder,
            move || {
                text("·")
                    .text_xs()
                    .w(px(14.0))
                    .text_center()
                    .text_color(move || theme().muted_foreground)
            },
        ))
        .child(text(label).text_sm().flex_1())
}

#[component]
pub fn TreeDemo() -> impl IntoElement {
    let items = workspace();
    let expanded = signal(vec![SharedString::from("src")]);
    let selected = signal(None::<SharedString>);
    let status = move || {
        locale::app_locale();
        match selected.get() {
            Some(id) => t!("lists.tree.selected", id = id).to_string(),
            None => t!("lists.tree.nothing").to_string(),
        }
    };
    view()
        .flex_1()
        .gap_2()
        .pb_4()
        .child(heading("lists.tree.title").child(note("lists.tree.note")))
        .child(
            tree()
                .items(items)
                .expanded(move || Some(expanded.get()))
                .selected(move || selected.get())
                .accessibility_label("Workspace")
                .list_class("p-2")
                .item_class(
                    "flex-row items-center h-9 pr-2 rounded-md text-sm \
                     hover:bg-accent/50 selected:bg-accent selected:text-accent-foreground",
                )
                .on_expanded_change(move |ids: &Vec<SharedString>| expanded.set(ids.clone()))
                .on_selected_change(move |id: &SharedString| selected.set(Some(id.clone())))
                .render_item(move |entry: &TreeEntry| workspace_row(entry.clone(), expanded))
                .h(px(360.0))
                .rounded_lg()
                .border_1()
                .border_color(move || theme().border)
                .bg(move || theme().card)
                .overflow_hidden(),
        )
        .child(
            text(status)
                .test_id("tree-status")
                .text_sm()
                .text_color(move || theme().muted_foreground),
        )
}
