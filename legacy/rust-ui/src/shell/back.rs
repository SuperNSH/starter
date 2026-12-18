use nsh_base::{dialog, theme};
use nsh_core::{element::AnyElement, prelude::*};

use crate::{
    shell::chrome,
    store::nav,
    ui::button::{ButtonSize, ButtonVariant, button_with},
};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BackStep {
    PopPage,
    AskExit,
    Exit,
}

pub fn back_step(depth: usize, exit_armed: bool) -> BackStep {
    if depth > 0 {
        BackStep::PopPage
    } else if exit_armed {
        BackStep::Exit
    } else {
        BackStep::AskExit
    }
}

#[derive(Default, Clone, PartialEq)]
pub struct PromptOpen(pub bool);

#[derive(Default, Clone, PartialEq)]
pub struct ExitArmed(pub bool);

fn prompt() -> Signal<PromptOpen> {
    global::<PromptOpen>()
}

fn arm(on: bool) {
    global::<ExitArmed>().set(ExitArmed(on));
}

pub fn install() {
    on_back_press(
        move || match back_step(nav::depth(), global::<ExitArmed>().get_untracked().0) {
            BackStep::PopPage => {
                nav::pop();
                arm(false);
                true
            }
            BackStep::AskExit => {
                prompt().set(PromptOpen(true));
                true
            }
            BackStep::Exit => false,
        },
    );
}

pub fn exit_prompt_dialog() -> AnyElement {
    let open = prompt();
    when(
        move || open.with(|open| open.0),
        || {
            dialog()
                .close_on_escape(false)
                .on_cancel(move || prompt().set(PromptOpen(false)))
                .flex_1()
                .flex_col()
                .items_center()
                .justify_center()
                .bg(move || theme().foreground.opacity(0.25))
                .child(
                    view()
                        .w(px(280.0))
                        .items_center()
                        .gap_2()
                        .p_4()
                        .rounded_lg()
                        .bg(move || theme().popover)
                        .border_1()
                        .border_color(move || theme().border)
                        .child(
                            text("Exit nsh-starter?")
                                .text_sm()
                                .font_weight(FontWeight::SEMIBOLD)
                                .text_color(move || theme().popover_foreground),
                        )
                        .child(
                            text("This closes the app.")
                                .text_xs()
                                .text_color(move || theme().muted_foreground),
                        )
                        .child(
                            view()
                                .flex_row()
                                .justify_end()
                                .gap_2()
                                .child(button_with(
                                    "Cancel",
                                    ButtonVariant::Ghost,
                                    ButtonSize::Medium,
                                    false,
                                    None,
                                    move || prompt().set(PromptOpen(false)),
                                ))
                                .child(button_with(
                                    "Exit",
                                    ButtonVariant::Danger,
                                    ButtonSize::Medium,
                                    false,
                                    None,
                                    exit,
                                )),
                        ),
                )
                .into_element()
        },
    )
    .into_element()
}

fn exit() {
    arm(true);
    prompt().set(PromptOpen(false));
    chrome::exit();
}
