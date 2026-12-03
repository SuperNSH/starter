use nsh_base::theme;
use nsh_core::prelude::*;

use crate::store::locale;
pub use crate::ui::form::{
    SubmitRule, error_line, hint_line, input_shell, message_banner, submit_first_form,
};
use crate::ui::text;

pub fn field_label(key: &'static str) -> AnyElement {
    text::label(locale::text(key)).into_element()
}

pub fn translated<T, H>(
    key: &'static str,
    rule: impl Fn(&T, &H) -> Option<String>,
) -> impl Fn(&T, &H) -> Option<String> {
    move |value, values| rule(value, values).map(|_| locale::text(key)())
}

pub fn confirm_discard_alert(
    title: &'static str,
    description: &'static str,
    confirm: &'static str,
    on_answer: impl Fn(bool) + 'static,
) {
    spawn(async move {
        let answer = nsh_base::alert_dialog()
            .title(locale::text(title)())
            .description(locale::text(description)())
            .cancel("cancel", locale::text("forms.cancel")())
            .destructive("confirm", locale::text(confirm)())
            .show()
            .await;
        let confirmed = matches!(answer, Ok(result) if result.action.as_deref() == Some("confirm"));
        on_answer(confirmed);
    });
}

pub fn field_section(title: &'static str, fields: impl IntoIterator<Item = View>) -> View {
    view()
        .w_full()
        .flex_col()
        .gap_3()
        .rounded_lg()
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().card)
        .p_4()
        .text_color(move || theme().card_foreground)
        .child(text::section_title(locale::text(title)))
        .children(fields)
}

pub fn field_row(
    label: &'static str,
    control: impl IntoElement,
    error: impl Fn() -> Option<String> + Copy + 'static,
) -> View {
    revealed_row(
        view()
            .flex_col()
            .gap_1p5()
            .child(field_label(label))
            .child(control)
            .child(error_line(error)),
        move || error().is_some(),
    )
}

const ROW_REVEAL_MARGIN: f32 = 16.0;

#[derive(Clone)]
pub struct RowReveal {
    scroll: nsh_core::element::ElementRef,
    content: nsh_core::element::ElementRef,
    inset_top: f32,
    rows: std::rc::Rc<std::cell::RefCell<Vec<RevealEntry>>>,
}

type RevealEntry = (nsh_core::element::ElementRef, std::rc::Rc<dyn Fn() -> bool>);

impl RowReveal {
    pub fn provide<H: Clone + PartialEq + 'static>(
        form: nsh_form::Form<H>,
        inset_top: f32,
    ) -> Self {
        let reveal = Self {
            scroll: element_ref(),
            content: element_ref(),
            inset_top,
            rows: Default::default(),
        };
        provide_context(reveal.clone());
        let hook = reveal.clone();
        form.on_submit_invalid(move |_: &H| hook.reveal_first_failing());
        reveal
    }

    pub fn scroll(&self, scroll: nsh_core::element::Scroll) -> nsh_core::element::Scroll {
        scroll.element_ref(&self.scroll)
    }

    pub fn content(&self, content: View) -> View {
        content.element_ref(&self.content)
    }

    fn reveal_first_failing(&self) {
        let failing = self
            .rows
            .borrow()
            .iter()
            .find(|(_, failed)| failed())
            .map(|(row, _)| *row);
        let Some(row) = failing else { return };
        let (scroll, content, inset_top) = (self.scroll, self.content, self.inset_top);
        spawn(async move {
            let (Some(row), Some(content)) = (row.measure().await, content.measure().await) else {
                return;
            };
            let top = row.page.y.0 - content.page.y.0 - ROW_REVEAL_MARGIN - inset_top;
            scroll.scroll_to(Point::new(px(0.0), px(top.max(-inset_top))), true);
        });
    }
}

pub fn revealed_row(row: View, failed: impl Fn() -> bool + 'static) -> View {
    let Some(reveal) = use_context::<RowReveal>() else {
        return row;
    };
    let target = element_ref();
    reveal
        .rows
        .borrow_mut()
        .push((target, std::rc::Rc::new(failed)));
    row.element_ref(&target)
}

pub fn page_header(title: &'static str, on_back: Option<impl Fn() + 'static>) -> View {
    view()
        .min_h(px(40.0))
        .flex_row()
        .items_center()
        .gap_1()
        .px_3()
        .border_b_1()
        .border_color(move || theme().border)
        .bg(move || theme().background)
        .children(on_back.map(|on_back| {
            crate::ui::button::icon_svg_button(crate::ui::icons::BACK, "Back", on_back)
        }))
        .child(text::label(locale::text(title)))
}
