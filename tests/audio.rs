//! The audio page's tests, on a manual clock: the clip's playhead and the
//! live input move only when a test runs the clock; drags select, scrub
//! and set the gain as a pointer would. The fake speaker records what the
//! clip player asks of the real one; a silent backend leaves the clock.

use std::{sync::Arc, time::Duration};

use nsh_core::{
    ImageData, Size,
    audio::{AudioBackend, AudioCommand, AudioError, AudioEvent, AudioSink},
    picker::PickedFile,
    prelude::*,
};
use nsh_engine::{Clock, EngineConfig, Root};
use nsh_starter::showcase::audio::audio_page;
use nsh_testing::{DragOptions, Headless};

#[component]
fn PageRoot() -> impl IntoElement {
    audio_page()
}

fn app() -> Headless {
    start(None)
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

fn start(audio: Option<Arc<dyn AudioBackend>>) -> Headless {
    let mut app = Headless::start(EngineConfig {
        viewport: Size::new(px(1024.0), px(2000.0)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        audio,
        ..EngineConfig::new(Root::of::<PageRoot>())
    })
    .expect("the engine starts");
    app.wait_for("text:0.00 s of 6.00 s")
        .expect("the page opens");
    app
}

fn drag(app: &mut Headless, selector: &str, dx: f32) -> Result<(), String> {
    app.drag(selector, point(px(dx), px(0.0)), DragOptions::default())
}

/// The seconds a readout starts with, as "1.25 s of 6.00 s" does.
fn seconds_in(app: &mut Headless, id: &str) -> f64 {
    let shown = app
        .screen()
        .texts()
        .into_iter()
        .find(|t| t.contains(" of 6.00 s"))
        .map(str::to_owned)
        .unwrap_or_else(|| panic!("{id} on screen"));
    shown
        .split(' ')
        .next()
        .and_then(|s| s.parse().ok())
        .expect("a number of seconds")
}

#[test]
fn play_moves_the_playhead_on_the_clock_and_stops_at_the_end() -> Result<(), String> {
    let mut app = app();
    app.press("role:button[Play]")?;
    app.run_for(Duration::from_secs(1))?;
    app.wait_for("text:1.00 s of 6.00 s")?;
    app.press("role:button[Pause]")?;
    app.run_for(Duration::from_secs(2))?;
    app.wait_for("text:1.00 s of 6.00 s")?;
    app.press("role:button[Play]")?;
    app.run_for(Duration::from_secs(6))?;
    app.wait_for("text:6.00 s of 6.00 s")?;
    app.wait_for("role:button[Play]")?;
    app.press("role:button[Stop]")?;
    app.wait_for("text:0.00 s of 6.00 s")?;
    Ok(())
}

#[test]
fn the_clip_plays_through_the_speaker_and_the_playhead_follows_it() -> Result<(), String> {
    let mut app = app();
    app.press("role:button[Play]")?;
    app.run_for(Duration::from_secs(1))?;
    app.press("role:button[Pause]")?;
    drag(&mut app, "id:audio-waveform", 2.0)?;
    let calls: Vec<(&str, String, Option<u128>)> = app
        .audio_calls()
        .iter()
        .map(|c| (c.command, c.src.clone(), c.position.map(|p| p.as_millis())))
        .collect();
    let src = "asset:/music/voice-clip.wav".to_owned();
    assert_eq!(calls[0], ("open", src.clone(), None));
    assert_eq!(calls[1], ("resume", src.clone(), None));
    assert_eq!(calls[2], ("pause", src.clone(), None));
    assert_eq!(calls[3].0, "seek");
    assert!(
        calls[3].2.is_some_and(|ms| (3_000..3_100).contains(&ms)),
        "{calls:?}"
    );
    // The speaker reaching the end stops the playhead there.
    app.press("role:button[Play]")?;
    app.end_audio()?;
    app.run_for(Duration::from_millis(10))?;
    app.wait_for("text:6.00 s of 6.00 s")?;
    app.wait_for("role:button[Play]")?;
    Ok(())
}

/// A speaker that says it is 2.5 s in as soon as it plays.
struct AheadSpeaker;

impl AudioBackend for AheadSpeaker {
    fn available(&self) -> bool {
        true
    }

    fn command(&self, command: AudioCommand, events: &AudioSink) {
        if matches!(command, AudioCommand::Resume { .. }) {
            events.send(AudioEvent::Playing);
            events.send(AudioEvent::Progress {
                position: Duration::from_millis(2_500),
                duration: Some(Duration::from_secs(6)),
            });
        }
    }
}

#[test]
fn the_playhead_goes_where_the_speaker_says_it_is() -> Result<(), String> {
    let mut app = start(Some(Arc::new(AheadSpeaker)));
    app.press("role:button[Play]")?;
    app.run_for(Duration::from_millis(10))?;
    let at = seconds_in(&mut app, "the readout");
    assert!((2.5..2.6).contains(&at), "the playhead is at {at} s");
    Ok(())
}

#[test]
fn without_sound_the_clock_moves_the_playhead() -> Result<(), String> {
    let mut app = start(Some(Arc::new(NoSpeaker)));
    app.press("role:button[Play]")?;
    app.run_for(Duration::from_secs(2))?;
    app.wait_for("text:2.00 s of 6.00 s")?;
    app.run_for(Duration::from_secs(5))?;
    app.wait_for("text:6.00 s of 6.00 s")?;
    app.wait_for("role:button[Play]")?;
    Ok(())
}

#[test]
fn a_drag_across_the_waveform_selects_a_region() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:No selection")?;
    drag(&mut app, "id:audio-waveform", 200.0)?;
    app.wait_for(r"text:/^Selected 3\.\d\d s – 4\.\d\d s · 1\.\d\d s$/")?;
    app.press("label:Clear selection")?;
    app.wait_for("text:No selection")?;
    Ok(())
}

#[test]
fn a_tap_on_the_waveform_moves_the_playhead() -> Result<(), String> {
    let mut app = app();
    drag(&mut app, "id:audio-waveform", 2.0)?;
    app.wait_for(r"text:/^3\.\d\d s of 6\.00 s$/")?;
    app.wait_for("text:No selection")?;
    Ok(())
}

#[test]
fn a_loop_keeps_the_playhead_inside_the_selection() -> Result<(), String> {
    let mut app = app();
    drag(&mut app, "id:audio-waveform", -200.0)?;
    app.wait_for(r"text:/^Selected 1\.\d\d s – 3\.\d\d s/")?;
    app.press("label:Loop selection")?;
    app.wait_for("text:/^Looping/")?;
    app.press("role:button[Play]")?;
    for _ in 0..6 {
        app.run_for(Duration::from_millis(700))?;
        let at = seconds_in(&mut app, "audio-position");
        assert!(
            (1.7..=3.01).contains(&at),
            "the playhead left the loop: {at}"
        );
    }
    Ok(())
}

#[test]
fn the_overview_scrubs_the_playhead_while_held() -> Result<(), String> {
    let mut app = app();
    app.drag_and_hold(
        "id:audio-overview",
        point(px(-300.0), px(0.0)),
        DragOptions::default(),
    )?;
    app.wait_for(r"text:/^1\.\d\d s of 6\.00 s$/")?;
    app.drop_held()?;
    drag(&mut app, "id:audio-overview", 300.0)?;
    app.wait_for(r"text:/^4\.\d\d s of 6\.00 s$/")?;
    Ok(())
}

#[test]
fn zoom_scroll_and_fit_change_the_window() -> Result<(), String> {
    let mut app = app();
    app.press("label:Zoom in")?;
    app.wait_for("text:Zoom 2× · 3.00 s shown from 0.00 s")?;
    app.press("label:Zoom in")?;
    app.wait_for("text:Zoom 4× · 1.50 s shown from 0.00 s")?;
    drag(&mut app, "label:Scroll", 2000.0)?;
    app.wait_for("text:Zoom 4× · 1.50 s shown from 4.50 s")?;
    app.press("label:Zoom to fit")?;
    app.wait_for("text:Zoom 1× · 6.00 s shown from 0.00 s")?;
    drag(&mut app, "id:audio-waveform", 160.0)?;
    app.press("label:Zoom to selection")?;
    app.wait_for(r"text:/^Zoom 5\.\d+× · 1\.\d\d s shown from 2\.9\d s$/")?;
    Ok(())
}

#[test]
fn the_live_meter_moves_on_the_clock_and_holds_when_stopped() -> Result<(), String> {
    let mut app = app();
    app.run_for(Duration::from_secs(1))?;
    app.wait_for(r"text:/^RMS -\d+\.\d · Peak -\d+\.\d · Hold -\d+\.\d dBFS$/")?;
    app.press("role:button[Stop input]")?;
    let frozen = app
        .screen()
        .texts()
        .into_iter()
        .find(|t| t.starts_with("RMS"))
        .map(str::to_owned)
        .ok_or("the levels show")?;
    app.run_for(Duration::from_secs(2))?;
    app.wait_for(&format!("text:{frozen}"))?;
    app.press("role:button[Start input]")?;
    app.wait_for("role:button[Stop input]")?;
    // Started again, the levels move on.
    app.run_for(Duration::from_secs(1))?;
    assert!(
        !app.screen().shows(&frozen),
        "the levels stayed at {frozen}"
    );
    Ok(())
}

#[test]
fn too_much_gain_clips_and_the_latch_resets() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:+0 dB")?;
    app.wait_for("text:No clipping")?;
    drag(&mut app, "label:Input gain", 2000.0)?;
    app.wait_for("text:+24 dB")?;
    app.run_for(Duration::from_secs(1))?;
    app.wait_for("text:Clipped")?;
    // The latch stays lit after the gain comes down, until reset.
    drag(&mut app, "label:Input gain", -4000.0)?;
    app.wait_for("text:-24 dB")?;
    app.run_for(Duration::from_secs(1))?;
    app.wait_for("text:Clipped")?;
    app.press("label:Reset clip")?;
    app.wait_for("text:No clipping")?;
    Ok(())
}

#[test]
fn the_spectrum_finds_the_tone_in_bars_and_line() -> Result<(), String> {
    let mut app = app();
    app.press("text:Tone")?;
    app.run_for(Duration::from_secs(1))?;
    app.wait_for(r"text:/^Loudest band near (4\d\d|5\d\d) Hz$/")?;
    app.press("text:Line")?;
    app.run_for(Duration::from_millis(200))?;
    app.wait_for(r"text:/^Loudest band near (4\d\d|5\d\d) Hz$/")?;
    app.press("text:Voice")?;
    app.run_for(Duration::from_secs(1))?;
    app.wait_for("text:/^Loudest band near|^Spectrum quiet/")?;
    Ok(())
}

/// The fake recorder, with a permission check the test can hold open so a
/// start stays in flight.
#[derive(Clone)]
struct HeldMic {
    fake: nsh_microphone::FakeBackend,
    gate: Arc<std::sync::Mutex<(bool, Option<std::task::Waker>)>>,
}

impl HeldMic {
    fn hold(&self, on: bool) {
        let mut gate = self.gate.lock().unwrap();
        gate.0 = on;
        if !on && let Some(waker) = gate.1.take() {
            waker.wake();
        }
    }
}

impl nsh_microphone::Backend for HeldMic {
    fn check_permissions(
        &self,
    ) -> nsh_microphone::BackendFuture<
        '_,
        Result<nsh_microphone::PermissionState, nsh_microphone::RecorderError>,
    > {
        let gate = self.gate.clone();
        Box::pin(async move {
            std::future::poll_fn(|cx| {
                let mut gate = gate.lock().unwrap();
                if gate.0 {
                    gate.1 = Some(cx.waker().clone());
                    std::task::Poll::Pending
                } else {
                    std::task::Poll::Ready(())
                }
            })
            .await;
            self.fake.check_permissions().await
        })
    }
    fn request_permissions(
        &self,
    ) -> nsh_microphone::BackendFuture<
        '_,
        Result<nsh_microphone::PermissionState, nsh_microphone::RecorderError>,
    > {
        self.fake.request_permissions()
    }
    fn list_input_devices(
        &self,
    ) -> nsh_microphone::BackendFuture<
        '_,
        Result<Vec<nsh_microphone::InputDevice>, nsh_microphone::RecorderError>,
    > {
        self.fake.list_input_devices()
    }
    fn is_encoder_supported(
        &self,
        encoder: nsh_microphone::Encoder,
    ) -> nsh_microphone::BackendFuture<'_, Result<bool, nsh_microphone::RecorderError>> {
        self.fake.is_encoder_supported(encoder)
    }
    fn start(
        &self,
        config: &nsh_microphone::RecordConfig,
        sink: nsh_microphone::ChunkSink,
    ) -> Result<(), nsh_microphone::RecorderError> {
        self.fake.start(config, sink)
    }
    fn pause(&self) -> Result<(), nsh_microphone::RecorderError> {
        self.fake.pause()
    }
    fn resume(&self) -> Result<(), nsh_microphone::RecorderError> {
        self.fake.resume()
    }
    fn amplitude(
        &self,
    ) -> nsh_microphone::BackendFuture<
        '_,
        Result<nsh_microphone::Amplitude, nsh_microphone::RecorderError>,
    > {
        self.fake.amplitude()
    }
    fn stop(
        &self,
    ) -> nsh_microphone::BackendFuture<
        '_,
        Result<nsh_microphone::StoppedRecording, nsh_microphone::RecorderError>,
    > {
        self.fake.stop()
    }
    fn cancel(
        &self,
    ) -> nsh_microphone::BackendFuture<'_, Result<(), nsh_microphone::RecorderError>> {
        self.fake.cancel()
    }
    fn dispose(
        &self,
    ) -> nsh_microphone::BackendFuture<'_, Result<(), nsh_microphone::RecorderError>> {
        self.fake.dispose()
    }
}

/// The microphone source on a fake recorder: chunks it delivers reach the
/// meter (a full-scale chunk lights the clip latch), Stop input ends the
/// recording, a start left behind mid-permission does not keep recording,
/// and a refused permission says so. One test, as the fake is the
/// process's one recorder.
///
/// Seen to fail: `mic::sink` dropping every chunk failed at the clip latch;
/// `start_mic` ignoring the start's error failed at the refusal; Stop input
/// only pausing the meter, and a pending start not cancelled on a switch,
/// each failed at its `fake.recording()` check.
#[test]
fn the_microphone_feeds_the_meter_and_reports_a_refusal() -> Result<(), String> {
    use nsh_microphone::{AudioChunk, ErrorKind, FakeBackend, PermissionState, Recorder};

    let fake = FakeBackend::new();
    let mic = HeldMic {
        fake: fake.clone(),
        gate: Arc::default(),
    };
    nsh_starter::services::microphone::use_recorder_for_process(Recorder::with_backend(
        mic.clone(),
    ));
    let mut app = app();
    app.press("text:Microphone")?;
    app.wait_for("text:Recording from the microphone")?;
    app.wait_for("text:No clipping")?;
    assert!(fake.push_chunk(AudioChunk {
        data: vec![i16::MAX; 1_600],
        sample_rate: 16_000,
        channels: 1,
    }));
    app.run_for(Duration::from_millis(200))?;
    app.wait_for("text:Clipped")?;

    // Stop input ends the recording; Start input records again.
    app.press("text:Stop input")?;
    app.run_for(Duration::from_millis(100))?;
    assert!(!fake.recording());
    app.press("text:Start input")?;
    app.wait_for("text:Recording from the microphone")?;
    assert!(fake.recording());

    // Back to the voice: the recording ends.
    app.press("text:Voice")?;
    app.run_for(Duration::from_millis(100))?;
    assert!(!fake.recording());

    // A switch away while the permission is pending: the late start ends.
    mic.hold(true);
    app.press("text:Microphone")?;
    app.wait_for("text:Asking for the microphone…")?;
    app.press("text:Voice")?;
    mic.hold(false);
    app.run_for(Duration::from_millis(100))?;
    assert!(!fake.recording());

    fake.set_check_permissions(Ok(PermissionState::Denied));
    app.press("text:Microphone")?;
    app.wait_for(&format!(
        "text:Microphone unavailable: {}",
        ErrorKind::PermissionDenied.message()
    ))?;
    Ok(())
}

/// `seconds` of a 220 Hz tone as a mono 16-bit WAV at 8 kHz.
fn tone_wav(seconds: u32) -> Vec<u8> {
    let rate = 8_000_u32;
    let frames = rate * seconds;
    let mut out = Vec::new();
    for chunk in [
        &b"RIFF"[..],
        &(36 + frames * 2).to_le_bytes(),
        b"WAVEfmt ",
        &16_u32.to_le_bytes(),
        &1_u16.to_le_bytes(),
        &1_u16.to_le_bytes(),
        &rate.to_le_bytes(),
        &(rate * 2).to_le_bytes(),
        &2_u16.to_le_bytes(),
        &16_u16.to_le_bytes(),
        b"data",
        &(frames * 2).to_le_bytes(),
    ] {
        out.extend_from_slice(chunk);
    }
    for n in 0..frames {
        let s = (n as f32 / rate as f32 * 220.0 * std::f32::consts::TAU).sin() * 8_000.0;
        out.extend_from_slice(&(s as i16).to_le_bytes());
    }
    out
}

#[test]
fn an_opened_file_draws_and_plays_in_pieces_and_a_bad_one_says_why() -> Result<(), String> {
    let mut app = app();
    let mut answers = vec![
        PickedFile::new("notes.txt", "", ImageData::new(b"hello".to_vec())),
        PickedFile::new("tone.wav", "", ImageData::new(tone_wav(10))),
    ];
    app.on_pick(move |_| answers.pop().into_iter().collect());
    app.wait_for("id:audio-file >> text:Bundled voice clip · 8000 Hz · mono")?;
    app.press("label:Open audio file")?;
    app.wait_for("id:audio-file >> text:tone.wav · 8000 Hz · mono")?;
    app.wait_for("text:0.00 s of 10.00 s")?;
    app.press("role:button[Play]")?;
    app.run_for(Duration::from_millis(100))?;
    let calls = |app: &Headless| {
        app.audio_calls()
            .iter()
            .map(|c| c.command)
            .collect::<Vec<_>>()
            .join(" ")
    };
    assert_eq!(calls(&app), "load play", "the first piece plays");
    // A second before the piece ends the next loads; at its end it plays.
    app.run_for(Duration::from_millis(3_500))?;
    assert_eq!(calls(&app), "load play load");
    app.run_for(Duration::from_secs(1))?;
    assert_eq!(calls(&app), "load play load stop unload play");
    app.wait_for("text:/^4\\.[56]\\d s of 10\\.00 s$/")?;
    app.press("label:Open audio file")?;
    app.wait_for(
        "id:audio-file >> text:notes.txt did not open: not an audio file this page reads (WAV, FLAC, MP3, Ogg)",
    )?;
    app.wait_for("text:/ of 10\\.00 s$/")?;
    Ok(())
}
