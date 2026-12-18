use nsh_base::theme;
use nsh_core::prelude::*;
use nsh_extra::speech::{self, SpeechEvent, SpeechRequest};

use rust_i18n::t;

use super::widgets::{action_button, hint, panel};
use crate::store::locale;

#[component]
fn SpeechCard() -> impl IntoElement {
    let available = signal(None::<bool>);
    let listening = signal(false);
    let transcript = signal(String::new());
    let owner = Owner::current();
    spawn(async move {
        let ok = speech::available().await;
        if owner.is_live() {
            available.set(Some(ok));
        }
    });
    panel(
        "platform.speech.title",
        [
            text(move || {
                locale::app_locale();
                let key = match available.get() {
                    Some(true) => "platform.speech.available",
                    Some(false) => "platform.speech.unavailable",
                    None => "platform.speech.checking",
                };
                t!(key).to_string()
            })
            .text_sm()
            .text_color(move || {
                if available.get() == Some(true) {
                    theme().foreground
                } else {
                    theme().muted_foreground
                }
            })
            .into_element(),
            action_button(
                "platform-speech-start",
                move || {
                    locale::app_locale();
                    if listening.get() {
                        t!("platform.speech.listening").to_string()
                    } else {
                        t!("platform.speech.start").to_string()
                    }
                },
                move || {
                    if listening.get_untracked() {
                        return;
                    }
                    listening.set(true);
                    transcript.set(String::new());
                    let owner = Owner::current();
                    let mut session = speech::recognize(SpeechRequest::default());
                    spawn(async move {
                        while let Some(event) = session.next().await {
                            if !owner.is_live() {
                                break;
                            }
                            if let SpeechEvent::Result { text, .. } = event {
                                transcript.set(text);
                            }
                        }
                        if owner.is_live() {
                            listening.set(false);
                        }
                    });
                },
            )
            .into_element(),
            text(move || {
                locale::app_locale();
                let heard = transcript.get();
                if heard.is_empty() {
                    t!("platform.speech.transcript_empty").to_string()
                } else {
                    heard
                }
            })
            .text_sm()
            .test_id("platform-speech-transcript")
            .into_element(),
            hint("platform.speech.note"),
        ],
    )
}

pub(crate) fn card() -> AnyElement {
    view().child(speech_card()).into_element()
}
