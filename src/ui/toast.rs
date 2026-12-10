use std::{rc::Rc, time::Duration};

use nsh_base::{
    Anchor, ToastManager, ToastMotion, ToastOptions, ToastStackState, ToastTransitionStatus, theme,
    toast, toast_stack,
};
use nsh_core::{prelude::*, time::now};

use super::button::{ButtonSize, ButtonVariant, button_with};

const TICK: Duration = Duration::from_millis(50);

#[derive(Clone)]
pub struct ToastAction {
    label: SharedString,
    run: Rc<dyn Fn()>,
}

impl PartialEq for ToastAction {
    fn eq(&self, other: &Self) -> bool {
        self.label == other.label && Rc::ptr_eq(&self.run, &other.run)
    }
}

#[derive(Clone, PartialEq)]
struct ToastItem {
    message: SharedString,
    action: Option<ToastAction>,
}

#[derive(Clone, Default, PartialEq)]
struct Pending(Vec<ToastItem>);

#[derive(Clone, Default, PartialEq)]
struct NextId(u64);

fn queue() -> Signal<Pending> {
    global::<Pending>()
}

pub fn notify(message: impl Into<SharedString>) {
    queue().update(|q| {
        q.0.push(ToastItem {
            message: message.into(),
            action: None,
        })
    });
}

pub fn notify_with_action(
    message: impl Into<SharedString>,
    label: impl Into<SharedString>,
    on_press: impl Fn() + 'static,
) {
    queue().update(|q| {
        q.0.push(ToastItem {
            message: message.into(),
            action: Some(ToastAction {
                label: label.into(),
                run: Rc::new(on_press),
            }),
        })
    });
}

#[derive(Clone, PartialEq, Props)]
pub struct ToastHostProps {}

#[component]
pub fn ToastHost(_props: ToastHostProps) -> impl IntoElement {
    let manager = stored(ToastManager::<u64, ToastItem>::new(ToastMotion::sonner()));
    let shown = signal(Vec::<(u64, ToastItem, ToastTransitionStatus)>::new());
    let state = ToastStackState::new();
    let next_id = global::<NextId>();
    let sync = move || {
        shown.set(manager.with(|m| {
            m.visible(3)
                .map(|(id, item, status)| (*id, item.clone(), status))
                .collect::<Vec<_>>()
        }))
    };
    effect(move || {
        let drained = queue().with(|q| q.0.clone());
        if drained.is_empty() {
            return;
        }
        untracked(|| {
            queue().set(Pending::default());
            for message in drained {
                next_id.update(|n| n.0 += 1);
                let id = next_id.get_untracked().0;
                manager.with(|m| {
                    m.push(
                        id,
                        message,
                        ToastOptions::timeout(Some(Duration::from_secs(5))),
                        now(),
                    )
                });
            }
            sync();
        });
    });
    // Tick only while a toast is up: an idle app must not wake.
    let up = computed(move || shown.with(|rows| !rows.is_empty()));
    effect(move || {
        if up.get() {
            set_interval(TICK, move || {
                if manager.with(|m| m.advance(now(), state.is_expanded()).changed) {
                    sync();
                }
            });
        }
    });
    toast_stack()
        .placement(Anchor::BottomCenter)
        .state(state)
        .w(px(340.0))
        .child(each(
            shown,
            |(id, _, _)| *id,
            move |item, _| {
                toast()
                    .transition_status(move || item.get().2)
                    .accessibility_label(move || Some(item.get().1.message.clone()))
                    .on_dismiss_request(move || {
                        manager.with(|m| m.dismiss(&item.get().0, now()));
                    })
                    .flex_col()
                    .rounded_xl()
                    .px_4()
                    .py_3()
                    .bg(move || theme().card)
                    .border_1()
                    .border_color(move || theme().border)
                    .shadow_lg()
                    .transition_all()
                    .duration(200.0)
                    .swiping_class("transition-none")
                    .starting_class("opacity-0 translate-y-4")
                    .ending_class("opacity-0 scale-95")
                    .child(
                        text(move || item.get().1.message.clone())
                            .text_sm()
                            .font_weight(FontWeight::MEDIUM)
                            .text_color(move || theme().card_foreground),
                    )
                    .child(
                        text("Swipe to dismiss")
                            .text_xs()
                            .text_color(move || theme().muted_foreground),
                    )
                    .child(dynamic(move || {
                        let id = item.get_untracked().0;
                        match item.get_untracked().1.action {
                            Some(action) => {
                                let label = action.label.clone();
                                view()
                                    .flex_row()
                                    .child(button_with(
                                        label,
                                        ButtonVariant::Secondary,
                                        ButtonSize::Small,
                                        false,
                                        None,
                                        move || {
                                            (action.run)();
                                            manager.with(|m| m.dismiss(&id, now()));
                                        },
                                    ))
                                    .into_element()
                            }
                            None => view().into_element(),
                        }
                    }))
            },
        ))
}
