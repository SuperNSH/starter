//! The ai chat page's tests, on a manual clock: replies stream from the
//! simulated model only as the test moves the clock.

use std::time::Duration;

use nsh_core::{Size, prelude::*};
use nsh_engine::{Clock, EngineConfig, Root};
use nsh_starter::showcase::ai_chat::ai_chat_page;
use nsh_testing::{DialogAnswer, Headless};

#[component]
fn PageRoot() -> impl IntoElement {
    ai_chat_page()
}

fn app_of(width: f32) -> Headless {
    let mut app = Headless::start(EngineConfig {
        viewport: Size::new(px(width), px(900.0)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(Root::of::<PageRoot>())
    })
    .expect("the engine starts");
    app.wait_for("text:How can I help?").unwrap();
    app
}

fn app() -> Headless {
    app_of(1024.0)
}

/// Whether any text on screen contains `part` (spans join into lines).
fn shows_part(app: &Headless, part: &str) -> bool {
    app.screen().texts().iter().any(|t| t.contains(part))
}

fn wait_part(app: &mut Headless, part: &str) -> Result<(), String> {
    app.wait_until(part, Duration::from_secs(5), |screen| {
        screen.texts().iter().any(|t| t.contains(part))
    })
}

#[test]
fn a_sent_message_streams_to_completion_on_the_clock() -> Result<(), String> {
    let mut app = app();
    assert!(!app.screen().enabled("Send")?, "Send waits for a draft");
    app.type_text("id:ai_chat-draft", "Plan my weekend")?;
    app.press_key("enter")?;
    app.wait_for("text:Plan my weekend")?;
    app.wait_for("text:Thinking…")?;
    app.wait_for("label:Stop the reply")?;
    // A few tokens in: part of the reply, not the end of it.
    app.run_for(Duration::from_millis(900))?;
    assert!(shows_part(&app, "A weekend plan"));
    assert!(!shows_part(&app, "on the way"));
    app.run_for(Duration::from_secs(5))?;
    wait_part(&mut app, "on the way")?;
    app.wait_for("text:Regenerate")?;
    // The first prompt names the conversation.
    assert_eq!(app.screen().count("text:Plan my weekend")?, 3);
    Ok(())
}

#[test]
fn shift_return_breaks_the_line_and_return_sends() -> Result<(), String> {
    let mut app = app();
    app.type_text("id:ai_chat-draft", "hello")?;
    app.press_key("shift+enter")?;
    app.type_text("id:ai_chat-draft", "there")?;
    assert_eq!(
        app.screen().input_text("id:ai_chat-draft")?,
        Some("hello\nthere")
    );
    app.press_key("enter")?;
    app.wait_for("text:hello\nthere")?;
    assert_eq!(app.screen().input_text("id:ai_chat-draft")?, Some(""));
    Ok(())
}

#[test]
fn stop_halts_the_reply_where_it_is() -> Result<(), String> {
    let mut app = app();
    app.press("Plan my weekend")?;
    app.run_for(Duration::from_millis(900))?;
    app.press("label:Stop the reply")?;
    app.wait_for("text:Stopped")?;
    app.run_for(Duration::from_secs(5))?;
    assert!(
        !shows_part(&app, "on the way"),
        "nothing arrives after Stop"
    );
    assert!(app.screen().enabled("Regenerate")?);
    Ok(())
}

#[test]
fn a_code_reply_renders_a_code_block_and_copies_it() -> Result<(), String> {
    let mut app = app();
    app.press("Write a Rust function")?;
    app.run_for(Duration::from_secs(5))?;
    app.wait_for("id:ai_chat-code-block")?;
    app.wait_for("text:rust")?;
    wait_part(&mut app, "input.chars().rev().collect()")?;
    // The heading and the list are drawn, without their markers.
    assert!(shows_part(&app, "Reversing a string in Rust"));
    assert!(!shows_part(&app, "## "));
    assert!(!shows_part(&app, "```"));
    app.press("Copy code")?;
    assert!(
        app.screen()
            .clipboard()
            .is_some_and(|c| c.starts_with("fn reverse(input: &str) -> String {"))
    );
    Ok(())
}

#[test]
fn switching_conversations_shows_each_ones_messages() -> Result<(), String> {
    let mut app = app();
    app.press("label:Say hello")?;
    app.wait_for("text:Hello there")?;
    assert_eq!(app.screen().count("text:How can I help?")?, 0);
    app.press("label:New chat")?;
    app.wait_for("text:How can I help?")?;
    assert_eq!(app.screen().count("text:Hello there")?, 0);
    Ok(())
}

#[test]
fn a_failed_reply_offers_retry_which_recovers() -> Result<(), String> {
    let mut app = app();
    app.press("Trigger an error")?;
    app.run_for(Duration::from_secs(3))?;
    app.wait_for("text:The connection dropped before the reply finished.")?;
    app.press("label:Retry the reply")?;
    app.run_for(Duration::from_secs(5))?;
    wait_part(&mut app, "This time the connection held.")?;
    assert_eq!(
        app.screen()
            .count("text:The connection dropped before the reply finished.")?,
        0
    );
    Ok(())
}

#[test]
fn regenerate_answers_again_and_copy_takes_the_reply() -> Result<(), String> {
    let mut app = app();
    app.press("Show me markdown")?;
    app.run_for(Duration::from_secs(5))?;
    wait_part(&mut app, "Markdown, rendered")?;
    app.press("Copy")?;
    assert!(
        app.screen()
            .clipboard()
            .is_some_and(|c| c.starts_with("# Markdown, rendered"))
    );
    app.press("Regenerate")?;
    app.run_for(Duration::from_secs(5))?;
    wait_part(&mut app, "Formatting at a glance")?;
    assert!(!shows_part(&app, "Markdown, rendered"));
    Ok(())
}

#[test]
fn a_conversation_is_renamed_and_deleted() -> Result<(), String> {
    let mut app = app();
    app.press("label:Say hello")?;
    app.press("label:Rename chat")?;
    app.clear("id:ai_chat-rename")?;
    app.type_text("id:ai_chat-rename", "Greetings")?;
    app.press("label:Save the name")?;
    // The header and the list row both carry the new name.
    app.wait_until("renamed", Duration::from_secs(2), |screen| {
        screen.count("text:Greetings") == Ok(2)
    })?;
    app.wait_for("label:Greetings")?;
    app.on_dialog(|_| DialogAnswer::Press("Delete".to_owned()));
    app.press("label:Delete chat")?;
    app.wait_for_gone("label:Greetings", Duration::from_secs(2))?;
    app.wait_for("text:How can I help?")?;
    Ok(())
}

#[test]
fn on_a_phone_the_list_and_the_chat_take_turns() -> Result<(), String> {
    let mut app = app_of(390.0);
    assert_eq!(app.screen().count("id:ai_chat-conversations")?, 0);
    app.press("label:Back to chats")?;
    app.wait_for("id:ai_chat-conversations")?;
    app.press("label:Say hello")?;
    app.wait_for("text:Hello there")?;
    assert_eq!(app.screen().count("id:ai_chat-conversations")?, 0);
    Ok(())
}
