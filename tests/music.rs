//! The music page's tests, on a manual clock: the engine moves only when
//! a test runs the clock, so track ends, repeat and pause are exact. The
//! test engine's fake speaker records what the page asks of the real
//! player; a silent backend shows the clock alone still plays.

use std::{sync::Arc, time::Duration};

use nsh_core::{
    Size,
    audio::{AudioBackend, AudioCommand, AudioError, AudioEvent, AudioSink},
    prelude::*,
};
use nsh_engine::{Clock, EngineConfig, Root};
use nsh_starter::showcase::music::music_page;
use nsh_testing::{DragOptions, Headless};

#[component]
fn PageRoot() -> impl IntoElement {
    music_page()
}

fn start(width: f32) -> Headless {
    start_with(width, None)
}

/// A machine with no sound: every player fails as it opens.
struct NoSpeaker;

impl AudioBackend for NoSpeaker {
    fn available(&self) -> bool {
        false
    }

    fn command(&self, command: AudioCommand, events: &AudioSink) {
        if matches!(command, AudioCommand::Open { .. }) {
            events.send(AudioEvent::Failed {
                error: AudioError::Unavailable,
                message: "no speaker".into(),
            });
        }
    }
}

fn start_with(width: f32, audio: Option<Arc<dyn AudioBackend>>) -> Headless {
    let mut app = Headless::start(EngineConfig {
        viewport: Size::new(px(width), px(2400.0)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        audio,
        ..EngineConfig::new(Root::of::<PageRoot>())
    })
    .expect("the engine starts");
    app.wait_for("label:Harbor Lights by The Low Tides")
        .expect("the grid shows");
    app
}

fn app() -> Headless {
    start(1024.0)
}

/// Opens the first album and plays its 30-second intro.
fn play_intro(app: &mut Headless) -> Result<(), String> {
    app.press("label:Harbor Lights by The Low Tides")?;
    app.press("label:Play Intro")?;
    app.wait_for("label:Pause")
}

/// The texts' order on screen, to compare where two titles sit.
fn position_of(app: &mut Headless, text: &str) -> usize {
    app.screen()
        .texts()
        .iter()
        .position(|t| *t == text)
        .unwrap_or_else(|| panic!("{text} on screen"))
}

#[test]
fn an_album_opens_and_a_track_plays_in_the_bar() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Nothing playing")?;
    play_intro(&mut app)?;
    assert_eq!(
        app.screen()
            .count("label:Cold Weather Songs by Northbound")?,
        0
    );
    app.wait_for("text:The Low Tides · Harbor Lights")?;
    app.wait_for("id:music-remaining >> text:-0:30")?;
    app.press("text:All albums")?;
    app.wait_for("label:Cold Weather Songs by Northbound")?;
    Ok(())
}

#[test]
fn time_moves_on_the_clock_and_a_track_end_plays_the_next() -> Result<(), String> {
    let mut app = app();
    play_intro(&mut app)?;
    app.run_for(Duration::from_secs(10))?;
    app.wait_for("id:music-elapsed >> text:0:10")?;
    app.wait_for("id:music-remaining >> text:-0:20")?;
    app.run_for(Duration::from_secs(21))?;
    app.wait_for("id:music-bar >> text:Salt Weather")?;
    app.wait_for("label:Pause")?;
    Ok(())
}

#[test]
fn pause_holds_the_position() -> Result<(), String> {
    let mut app = app();
    play_intro(&mut app)?;
    app.run_for(Duration::from_secs(4))?;
    app.press("label:Pause")?;
    app.run_for(Duration::from_secs(20))?;
    app.wait_for("id:music-elapsed >> text:0:04")?;
    app.press("label:Play")?;
    app.run_for(Duration::from_secs(2))?;
    app.wait_for("id:music-elapsed >> text:0:06")?;
    Ok(())
}

#[test]
fn repeat_one_replays_the_track_and_next_skips_it() -> Result<(), String> {
    let mut app = app();
    play_intro(&mut app)?;
    app.press("label:Repeat off")?;
    app.press("label:Repeat all")?;
    app.wait_for("label:Repeat one")?;
    app.run_for(Duration::from_secs(32))?;
    app.wait_for("id:music-bar >> text:Intro")?;
    app.wait_for("id:music-elapsed >> text:0:02")?;
    app.press("label:Next")?;
    app.wait_for("id:music-bar >> text:Salt Weather")?;
    app.press("label:Previous")?;
    app.wait_for("id:music-bar >> text:Intro")?;
    Ok(())
}

#[test]
fn the_queue_plays_before_the_album_continues() -> Result<(), String> {
    let mut app = app();
    play_intro(&mut app)?;
    app.wait_for("text:Queue empty")?;
    // Track 4 to the end of the queue, then track 5 in front of it.
    let fourth = "Neon Corridor";
    let fifth = "Silver Tide";
    app.press(&format!("label:Add to queue {fourth}"))?;
    app.press(&format!("label:Play next {fifth}"))?;
    app.wait_for("text:2 queued")?;
    app.press("label:Next")?;
    app.wait_for(&format!("id:music-bar >> text:{fifth}"))?;
    app.wait_for("text:1 queued")?;
    app.press(&format!("label:Remove {fourth} from queue"))?;
    app.wait_for("text:Queue empty")?;
    app.press("label:Next")?;
    app.wait_for("id:music-bar >> text:Salt Weather")?;
    Ok(())
}

#[test]
fn a_dragged_playlist_row_lands_in_its_new_place() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:6 tracks · 22 min")?;
    assert!(position_of(&mut app, "Salt Weather") < position_of(&mut app, "Winter Distance"));
    app.drag(
        "id:music-grip-1",
        point(px(0.0), px(56.0)),
        DragOptions::default(),
    )?;
    app.run_for(Duration::from_secs(1))?;
    assert!(position_of(&mut app, "Winter Distance") < position_of(&mut app, "Salt Weather"));
    // The buttons do the same for keyboard users, and back.
    app.press("label:Move up Salt Weather")?;
    app.run_for(Duration::from_secs(1))?;
    assert!(position_of(&mut app, "Salt Weather") < position_of(&mut app, "Winter Distance"));
    Ok(())
}

#[test]
fn playlist_rows_are_added_removed_and_played() -> Result<(), String> {
    let mut app = app();
    app.press("label:Remove Slow Arcade")?;
    app.wait_for("text:/^5 tracks/")?;
    app.press("label:Harbor Lights by The Low Tides")?;
    app.press("label:Add to playlist Intro")?;
    app.wait_for("text:/^6 tracks/")?;
    app.press("label:Play playlist")?;
    app.wait_for("id:music-bar >> text:Salt Weather")?;
    app.wait_for("text:The Low Tides · Playlist")?;
    app.wait_for("id:music-upcoming >> text:Winter Distance")?;
    Ok(())
}

#[test]
fn shuffle_repeat_and_like_toggle_their_state() -> Result<(), String> {
    let mut app = app();
    play_intro(&mut app)?;
    app.press("label:Shuffle off")?;
    app.wait_for("label:Shuffle on")?;
    // Shuffle keeps the playing track and reorders what follows.
    app.wait_for("id:music-bar >> text:Intro")?;
    app.press("label:Like")?;
    app.wait_for("label:Unlike")?;
    app.press("label:Unlike")?;
    app.wait_for("label:Like")?;
    Ok(())
}

#[test]
fn the_seek_and_volume_sliders_drive_the_engine() -> Result<(), String> {
    let mut app = app();
    play_intro(&mut app)?;
    app.press("label:Pause")?;
    app.drag(
        "label:Seek",
        point(px(4000.0), px(0.0)),
        DragOptions::default(),
    )?;
    app.wait_for("id:music-remaining >> text:-0:00")?;
    app.wait_for("id:music-volume >> text:80%")?;
    app.drag(
        "label:Volume",
        point(px(-400.0), px(0.0)),
        DragOptions::default(),
    )?;
    app.wait_for("id:music-volume >> text:0%")?;
    app.press("label:Unmute")?;
    app.wait_for("id:music-volume >> text:80%")?;
    app.press("label:Mute")?;
    app.wait_for("id:music-volume >> text:0%")?;
    Ok(())
}

#[test]
fn a_phone_width_keeps_the_bar_and_leaves_volume_to_the_device() -> Result<(), String> {
    let mut app = start(390.0);
    play_intro(&mut app)?;
    app.wait_for("label:Seek")?;
    assert_eq!(app.screen().count("label:Volume")?, 0);
    Ok(())
}

/// What the page asked of the fake speaker, as `command src` lines.
fn calls(app: &Headless) -> Vec<String> {
    app.audio_calls()
        .iter()
        .map(|c| match (c.command, c.position, c.volume) {
            ("seek", Some(at), _) => format!("seek {}", at.as_millis()),
            ("set", _, Some(v)) => format!("set {v}"),
            (command, ..) => format!("{command} {}", c.src),
        })
        .collect()
}

#[test]
fn a_track_plays_its_albums_loop_through_the_speaker() -> Result<(), String> {
    let mut app = app();
    play_intro(&mut app)?;
    assert_eq!(
        calls(&app),
        [
            "open asset:/music/album-1.wav",
            "resume asset:/music/album-1.wav"
        ]
    );
    // Paused, so the drag's clock does not carry on past the end. A seek
    // to the intro's end, 30 s in, lands 6 s into the 8 s loop.
    app.press("label:Pause")?;
    app.drag(
        "label:Seek",
        point(px(4000.0), px(0.0)),
        DragOptions::default(),
    )?;
    let tail = calls(&app);
    assert_eq!(tail[2], "pause asset:/music/album-1.wav");
    assert!(tail[3..].iter().all(|c| c.starts_with("seek ")), "{tail:?}");
    assert_eq!(tail.last().map(String::as_str), Some("seek 6000"));
    app.press("label:Play")?;
    assert_eq!(
        calls(&app).last().map(String::as_str),
        Some("resume asset:/music/album-1.wav")
    );
    // The next track plays the same loop at its own rate.
    app.press("label:Next")?;
    app.wait_for("id:music-bar >> text:Salt Weather")?;
    let tail = calls(&app);
    assert!(tail.contains(&"set 0.8".to_owned()), "{tail:?}");
    let set = app.audio_calls().into_iter().rfind(|c| c.command == "set");
    assert_eq!(set.and_then(|c| c.rate), Some(0.9));
    // Another album opens its own loop; the volume follows the bar.
    app.press("text:All albums")?;
    app.press("label:Cold Weather Songs by Northbound")?;
    app.press("label:Play Intro")?;
    app.drag(
        "label:Volume",
        point(px(-400.0), px(0.0)),
        DragOptions::default(),
    )?;
    app.wait_for("id:music-volume >> text:0%")?;
    let tail = calls(&app);
    assert!(
        tail.contains(&"open asset:/music/album-3.wav".to_owned()),
        "{tail:?}"
    );
    assert_eq!(tail.last().map(String::as_str), Some("set 0"));
    Ok(())
}

#[test]
fn the_bar_follows_where_the_speaker_is() -> Result<(), String> {
    let mut app = app();
    play_intro(&mut app)?;
    app.run_for(Duration::from_secs(5))?;
    app.wait_for("id:music-elapsed >> text:0:05")?;
    // The speaker reports its loop back at the start: 8 s, not 5.
    app.end_audio()?;
    app.run_for(Duration::from_millis(10))?;
    app.wait_for("id:music-elapsed >> text:0:08")?;
    Ok(())
}

/// A speaker that cannot decode the first album but plays the rest.
#[derive(Default)]
struct BadFirstAlbum {
    opened: std::sync::Mutex<Vec<String>>,
}

impl AudioBackend for BadFirstAlbum {
    fn available(&self) -> bool {
        true
    }

    fn command(&self, command: AudioCommand, events: &AudioSink) {
        if let AudioCommand::Open { src, .. } = command {
            let bad = src.ends_with("album-1.wav");
            self.opened.lock().unwrap().push(src);
            if bad {
                events.send(AudioEvent::Failed {
                    error: AudioError::Decode,
                    message: "bad file".into(),
                });
            }
        }
    }
}

#[test]
fn one_album_failing_leaves_the_next_audible() -> Result<(), String> {
    let speaker = Arc::new(BadFirstAlbum::default());
    let mut app = start_with(1024.0, Some(speaker.clone()));
    play_intro(&mut app)?;
    app.run_for(Duration::from_millis(100))?;
    app.press("text:All albums")?;
    app.press("label:Cold Weather Songs by Northbound")?;
    app.press("label:Play Intro")?;
    app.run_for(Duration::from_millis(100))?;
    let opened = speaker.opened.lock().unwrap().clone();
    assert!(
        opened.iter().any(|src| src.ends_with("album-3.wav")),
        "the next album never reached the speaker: {opened:?}"
    );
    Ok(())
}

#[test]
fn without_sound_the_clock_still_plays_the_album() -> Result<(), String> {
    let mut app = start_with(1024.0, Some(Arc::new(NoSpeaker)));
    play_intro(&mut app)?;
    app.run_for(Duration::from_secs(10))?;
    app.wait_for("id:music-elapsed >> text:0:10")?;
    app.run_for(Duration::from_secs(21))?;
    app.wait_for("id:music-bar >> text:Salt Weather")?;
    app.press("label:Pause")?;
    app.run_for(Duration::from_secs(5))?;
    app.wait_for("id:music-elapsed >> text:0:01")?;
    Ok(())
}
